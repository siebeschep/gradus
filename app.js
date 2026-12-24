const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const veilig = u => /^https:\/\//i.test(u || '');
function buiten(tekst, url, klas) { const a = el('a', klas, tekst); if (veilig(url)) Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer' }); return a; }
const pct = x => x === null || x === undefined ? '–' : Math.round(x) + '%';
const getal = x => String(Math.round(x * 10) / 10).replace('.', ',');
const kleuren = ['#6366f1', '#0891b2', '#16a34a', '#db2777', '#ea580c', '#ca8a04', '#9333ea', '#2563eb'];
// Vaste kleuren per vak, zoals in Krijt.
// Zoals in de Smartschool-planner. De deelvakken (biologie, chemie, fysica) gaan voor op "BTCSW".
const VAKKLEUR = [[/accent/i, '#ade9fb'], [/stemwet|biotechno/i, '#56e09f'], [/geschied/i, '#ff9500'], [/godsd|zedenleer/i, '#da3309'], [/biolog/i, '#2b8315'], [/fysica/i, '#d726a5'], [/chemie/i, '#00b5e2'], [/btcsw/i, '#0f9f76'], [/wiskunde/i, '#2670ea'], [/nederlands/i, '#7b50e6'], [/engels/i, '#ee0000'], [/aardr/i, '#7a7a30'], [/kompas/i, '#e5007f'], [/lichamelijk|^lo\b/i, '#b06510'], [/frans/i, 'var(--frans)'], [/duits/i, '#b7791f']];
const kleurVan = n => VAKKLEUR.find(([r]) => r.test(n || ''))?.[1] || kleuren[[...(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % kleuren.length];
const licht = k => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(k.slice(i, i + 2), 16) / 255) ** 2.2); return 0.21 * r + 0.72 * g + 0.07 * b > 0.3; };
const kleur = (node, naam) => { const k = naam ? kleurVan(naam) : '#64748b'; node.style.setProperty('--vk', k); node.style.setProperty('--op', k.startsWith('var') ? 'var(--frans-op)' : licht(k) ? '#14202e' : '#ffffff'); return node; };
const kort = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'numeric' }) : '';
const lang = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' });
const uur = s => new Date(s).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
const dag0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const leeg = (t, ...acties) => el('div', 'leeg mut', el('span', 'leegtekst', t), acties.length ? el('div', 'knoppen', ...acties) : null);
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const stip = naam => { const s = el('i', 'stip'); s.style.background = kleurVan(naam); return s; };

const smal = () => matchMedia('(max-width:820px)').matches;
const aanraak = () => matchMedia('(pointer:coarse)').matches;
let detail = false, lijstStand = 0; // op gsm: lijst of inhoud
// Standaard de periode waarin je nu zit (volgens de semesterdata van jezelf, je school of de beheerder).
const huidigSemester = () => String(semesterOp(new Date().toLocaleDateString('sv-SE')));
let scherm = 'vandaag', week = 0, weergave = 'tabel', periode = '1', gekozenVak = '', gekozenBericht = '', gekozenMap = '', pad = [], zoek = '';

// ---------- melding en fouten ----------
let toastTijd;
function toast(t, actie, knopTekst = 'Ongedaan maken', blijft = false) {
  const z = $('toast'); z.replaceChildren(t); z.classList.toggle('fout', blijft); z.setAttribute('role', blijft ? 'alert' : 'status');
  if (blijft) { const x = el('button', 'toastweg', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Sluiten'); x.onclick = () => { z.hidden = true; }; z.append(x); }
  if (actie) { const k = el('button', 'toastknop', knopTekst); k.type = 'button'; k.onclick = () => { z.hidden = true; clearTimeout(toastTijd); actie(); }; z.append(k); }
  z.hidden = false; z.style.animation = 'none'; void z.offsetWidth; z.style.animation = '';
  clearTimeout(toastTijd); if (!blijft) toastTijd = setTimeout(() => z.hidden = true, actie ? 6000 : 4000); // een fout blijft staan tot je ze wegklikt
}
// Kleine confetti rond een vinkje.
function deeltjes(x, y) {
  if (rustig()) return;
  const kleuren = ['#15803d', '#4f46e5', '#f59e0b', '#ec4899', '#0ea5e9'];
  for (let i = 0; i < 10; i++) {
    const d = el('i', 'deeltje'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.background = kleuren[i % kleuren.length]; document.body.append(d);
    const hoek = i / 10 * Math.PI * 2 + Math.random() * .5, afst = 22 + Math.random() * 20;
    d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(hoek) * afst}px),calc(-50% + ${Math.sin(hoek) * afst}px)) scale(.2)`, opacity: 0 }],
      { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => d.remove();
  }
}
const middenVan = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// Een rij schuift weg voor ze verdwijnt; de rijen eronder schuiven mee omhoog.
function uitRij(rij) {
  const h = rij.offsetHeight, cs = getComputedStyle(rij);
  if (rustig()) return rij.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.catch(() => {});
  rij.style.overflow = 'hidden';
  const a = rij.animate([{ height: h + 'px', opacity: rij.style.opacity === '0' ? 0 : 1, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
    { height: '0px', opacity: 0, marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  return a.finished.catch(() => {});
}
function meldFout(t) {
  const d = $('venster');
  knopTerug(); if (d.open) schud(d.querySelector('form .knop:not(.stil)'));
  if (!d.open) return toast(t, null, '', true); // een melding achter een open venster zie je niet
  d.querySelector('.fout-tekst')?.remove();
  d.append(el('p', 'fout-tekst rood', t));
}
const doe = async actie => { try { await actie(); teken(); } catch (e) { meldFout('Niet gelukt: ' + e.message); teken(); } };

// ---------- soort onderwijs ----------
const isHoger = () => inst.niveau === 'hogeschool' || inst.niveau === 'universiteit';
const mijnVakken = () => lijst('vak').filter(v => !!v.hoger === isHoger());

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
  const r = item?.rij, d = $('venster'), invoer = {};
  let huidig = item || start;
  if (soort === 'agenda' && huidig.soort) huidig = { ...huidig, keuze: keuzeVan(huidig) };
  const form = el('form', '', el('h3', 'vtitel', r ? 'Aanpassen' : 'Nieuw'));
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
    form.addEventListener('input', () => { tot.setCustomValidity(van.value && tot.value && tot.value < van.value ? 'Het einde ligt voor het begin.' : ''); if (tot.validity.valid) toonVeldFout(tot, ''); });
  }
  const sluit = () => d.close();
  form.append(el('div', 'knoppen',
    el('button', 'knop', 'Opslaan'),
    knop('knop stil', sluit, 'Annuleer'),
    ...(BEKIJK && r?.bron && r.eigen ? [knop('knop stil', () => doe(async () => { await zetRij(r, { eigen: null, verwijderd: false, gezien: null }); sluit(); }), 'Terug naar Smartschool')] : []),
    r && knop('knop stil rood', async () => { if (await bevestig('Dit item verwijderen?')) doe(async () => { await verwijderItem(r); sluit(); }); }, 'Verwijder')));
  let opslaan = false;
  form.onsubmit = e => {
    e.preventDefault();
    if (opslaan) return; // twee keer klikken maakt geen twee items
    const van = form.querySelector('[data-tijd=van]'), tot = form.querySelector('[data-tijd=tot]');
    if (van?.value && tot?.value && tot.value < van.value) return meldFout('Het einde ligt voor het begin.');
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
  delete d.dataset.ophalen;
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
// Wat uit Smartschool komt, krijgt geen knopje: tik het item aan om er een fout over te melden.
const ligtVast = item => !!item?.rij?.bron && !BEKIJK;
function klikbaar(node, actie) {
  node.classList.add('klik'); node.tabIndex = 0; node.setAttribute('role', 'button');
  node.onclick = e => { if (!e.target.closest('button,a,input')) actie(); };
  node.onkeydown = e => { if (e.target === node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actie(); } };
  return node;
}
const meldKnop = (soort, item) => !aan('melden') ? null : knop('meldklein', () => { if ($('venster').open) $('venster').close(); meldVenster(soort, item); }, '⚑ Fout melden');
const pen = (soort, item) => { if (ligtVast(item)) return null; const k = knop('pen', e => { e.stopPropagation(); bewerk(soort, item); }, icoon('pen')); k.title = 'Aanpassen'; k.setAttribute('aria-label', k.title); return k; };

// Een venster dat zelf een veld of knop kiest, geeft op een gsm meteen een keuzelijst of toetsenbord,
// en op een Mac een (in Safari halve) blauwe rand. Daarom gaat de aandacht eerst naar de titel.
function toonDialoog(d, lade) {
  sluitPop(); delete d.dataset.vuil;
  d.classList.remove('ruim'); d.classList.toggle('lade', !!lade);
  const titel = d.querySelector('h3');
  if (titel) { titel.tabIndex = -1; titel.autofocus = true; }
  if (d.open) { if (titel) titel.focus({ preventScroll: true }); return; } // de inhoud wisselde, het venster staat al open
  d.showModal();
  if (!d.dataset.ophalen && !lade && !smal()) groeiUit(d); // op gsm schuift het blad van onder in, een lade van opzij
  if (titel) titel.focus({ preventScroll: true });
}

// ---------- fout melden ----------
const NAMEN = Object.fromEntries(Object.entries(VELDEN).filter(([s]) => s !== 'hvak').flatMap(([, v]) => v).map(([k, n]) => [k, n]));
const toonWaarde = v => /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : v === true ? 'ja' : v === false ? 'nee' : Array.isArray(v) ? v.join(' / ') : String(v ?? '').slice(0, 300);
const itemTitel = w => [w.vak, w.titel || w.onderwerp || w.naam].filter(Boolean).join(' · ').slice(0, 200) || 'Item';
function meldVenster(soort, item) {
  const d = $('venster'), al = item && meldingen.find(m => m.status === 'open' && m.soort === soort && m.item_id === item.id);
  const kop = el('h3', '', 'Fout melden'); kop.id = 'vtitel';
  const tekst = el('textarea'); Object.assign(tekst, { rows: 4, maxLength: 1000, required: true, placeholder: item ? 'Bv. het punt moet 14/20 zijn' : 'Bv. de toets van wiskunde ontbreekt' });
  const velden = item ? (VELDEN[soort] || []).filter(([k]) => k !== 'klaar' && k !== 'formatief' && k !== 'url' && toonWaarde(item[k]) !== '') : [];
  const form = el('form', '', kop,
    item && el('p', 'mut', 'Dit komt uit Smartschool en kan je niet zelf aanpassen. Meld wat er fout is, dan past de beheerder het aan.'),
    item && el('dl', 'gegevens', ...velden.flatMap(([k, n]) => [el('dt', '', n.split(' (')[0]), el('dd', '', toonWaarde(item[k]))])),
    al ? el('p', 'klaarregel', `Je meldde dit al: "${al.tekst}"`) : el('label', '', 'Wat klopt er niet?', tekst),
    soort === 'bericht' && !al && el('p', 'mut', 'Meld je dit bericht, dan kan de beheerder het lezen tot de melding afgehandeld is.'),
    el('div', 'knoppen', !al && el('button', 'knop', 'Verstuur'), knop('knop stil', () => d.close(), al ? 'Sluiten' : 'Annuleer')));
  let bezig_ = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (bezig_ || tekst.value.trim().length < 3) return;
    bezig_ = true;
    const { error } = await db.from('meldingen').insert({ soort: item ? soort : '', item_id: item?.id || '', titel: item ? itemTitel(item) : 'Iets ontbreekt of klopt niet', tekst: tekst.value.trim() });
    bezig_ = false;
    if (error) return meldFout(/row-level security/i.test(error.message) ? 'Je hebt al veel open meldingen. Wacht tot er afgehandeld zijn.' : 'Niet gelukt: ' + error.message);
    d.close(); toast('Gemeld. De beheerder kijkt ernaar.');
    await laad(); teken();
  };
  delete d.dataset.uitleg;
  delete d.dataset.ophalen;
  d.replaceChildren(form);
  toonDialoog(d);
}
const meldKaart = () => !aan('melden') ? null : kaart('Mijn meldingen', el('p', 'mut', 'Klopt er iets niet aan wat uit Smartschool komt? Tik het item aan en kies "Fout melden", of meld het hier.'),
  ...meldingen.slice(0, 10).map(m => el('div', 'toets', el('div', 'rij', el('b', 'naam', m.titel), el('span', 'label' + (m.status === 'klaar' ? ' gedaan' : ''), m.status === 'klaar' ? 'Afgehandeld' : 'Open')),
    el('div', 'mut', m.tekst), m.antwoord ? el('div', '', 'Antwoord: ' + m.antwoord) : null)),
  el('div', 'knoppen', knop('meldklein', () => meldVenster('', null), '⚑ Fout melden')));

// ---------- punten ----------
const opDatum = l => [...l].sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
function behaald(l) { let s = 0, m = 0; for (const p of l) { const x = !isFormatief(p) && leesScore(p.score); if (x) { s += x.s; m += x.max; } } return m ? `${getal(s)}/${getal(m)}` : '–'; }
function trend(l) { const r = opDatum(l).filter(p => !isFormatief(p)).map(p => leesScore(p.score)).filter(Boolean).map(x => x.s / x.max * 100); return r.length < 2 ? 0 : Math.round(r[0] - r.slice(1).reduce((a, b) => a + b, 0) / (r.length - 1)); }
const trendEl = t => el('span', t > 2 ? 'op' : t < -2 ? 'neer' : 'mut', t > 2 ? `▲ ${t}` : t < -2 ? `▼ ${-t}` : '=');
function cijfers() {
  const punten = lijst('punt').filter(p => !periode || semesterVan(p) === Number(periode));
  const vakken = [...new Set(punten.map(p => p.vak || 'Zonder vak'))].sort((a, b) => a.localeCompare(b, 'nl')).map(naam => {
    const eigen = punten.filter(p => (p.vak || 'Zonder vak') === naam);
    return { naam, eigen, ...vakTotaal(eigen, inst.aandeel), punt: behaald(eigen), trend: trend(eigen) };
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
function nieuwePunten() {
  const gezien = gezienPunten();
  // Wat enkel op dit toestel als gezien stond, gaat eenmalig naar je instellingen zodat je andere toestellen het ook weten.
  if (!gezienGemigreerd && gebruiker && !BEKIJK && inst && gezienLokaal().some(id => !(inst.gezien || []).includes(id))) { gezienGemigreerd = true; bewaarInst({ gezien: [...gezien].slice(-300) }).catch(() => {}); }
  const alle = rijen.filter(r => r.soort === 'punt' && !r.verwijderd && r.bijgewerkt);
  if (alle.length < 2) return [];
  const start = Math.min(...alle.map(r => Date.parse(r.bijgewerkt))), grens = Date.now() - NIEUW_DAGEN * 864e5;
  return lijst('punt').filter(p => p.toegevoegd && leesScore(p.score) && Date.parse(p.toegevoegd) > start + 6 * 36e5 && Date.parse(p.toegevoegd) > grens && !gezien.has(p.id))
    .sort((x, y) => Date.parse(y.toegevoegd) - Date.parse(x.toegevoegd));
}
const isNieuw = p => nieuwePunten().some(x => x.id === p.id);
const formatiefLabel = p => isFormatief(p) ? el('span', 'label formatief', 'Formatief') : null;
const zetFormatief = p => doe(async () => {
  const wil = !isFormatief(p), waarde_ = wil === herkendFormatief(p) ? '' : wil ? 'ja' : 'nee';
  await bewaarItem('punt', p.rij, p.rij.bron ? { formatief: waarde_ } : { ...p.rij.eigen, formatief: waarde_ });
  toast(wil ? 'Formatief: telt niet meer mee.' : 'Telt weer mee.'); teken();
});
function detailPunt(p) {
  const f = isFormatief(p);
  markeerGezien(p);
  detailVenster(p.titel || 'Toets', kleurVan(p.vak), [p.vak, kort(p.datum)].filter(Boolean).join(' · '),
    [['Punt', p.score], ['Telt mee', f ? 'Nee, formatief' : 'Ja'], ['Onderdeel', p.onderdeel], ['Periode', p.periode], ['Leerkracht', p.leerkracht], ['Beschrijving', p.beschrijving], ['Feedback', p.feedback]], null,
    [knop('knop stil', () => { $('venster').close(); zetFormatief(p); }, f ? 'Toch laten meetellen' : 'Formatief maken'), meldKnop('punt', p)], 'p' + p.id);
}
const scoreNiveau = p => { const x = leesScore(p.score); if (!x || !x.max) return ''; const r = x.s / x.max; return r < .5 ? 'laag' : r < .7 ? 'mid' : 'hoog'; };
const toetsRegel = (p, metVak) => { const k = el('div', 'toets', el('div', 'rij', el('b', 'naam', p.titel || 'Toets'), el('span', 'rechts', isNieuw(p) ? el('span', 'label nieuwlabel', 'Nieuw') : null, formatiefLabel(p), el('b', 'score ' + scoreNiveau(p), p.score || '–'), meerKnop(() => puntActies(p), p.titel))),
  el('div', 'mut', [metVak && p.vak, kort(p.datum), p.onderdeel, p.leerkracht, p.klas?.length && 'klas: ' + p.klas.join(', ')].filter(Boolean).join(' · ')), p.feedback && el('div', '', p.feedback));
  metMenu(k, () => puntActies(p)); metOpen(k, 'p' + p.id, () => detailPunt(p));
  return ligtVast(p) ? klikbaar(k, () => detailPunt(p)) : k; };
function kpis(c, extra) {
  const a = aan('doelen') ? alarm(c.totaal, 50, doelVan('totaal')) : '';
  return el('div', 'kpis', ...[['Totaal', pct(c.totaal), a ? ALARM[a].toLowerCase() : `gemiddelde van ${c.vakken.filter(v => v.totaal !== null).length} vakken`, a], ['Sterkste vak', pct(c.rang[0]?.totaal), c.rang[0]?.naam || ''], ['Zwakste vak', pct(c.rang.at(-1)?.totaal), c.rang.at(-1)?.naam || ''], extra]
    .map(([a, b, d, al]) => el('div', 'kaart kpi' + (al ? ' a-' + al : ''), el('div', 'mut', a), el('b', '', b), el('div', 'mut', d))));
}

// Overzichtskaart bovenaan Punten: cirkel met het totaal, eronder of ernaast de belangrijkste cijfers.
// Telt het getal in de ring op van 0 naar de waarde, en laat de ring meelopen. Enkel als de waarde veranderd is.
const telGezien = new Map();
function telOp(ring, waarde, procent) {
  const sleutel = ring.querySelector('small')?.textContent + '|' + (typeof scherm !== 'undefined' ? scherm : ''), m = String(waarde).match(/-?\d+(?:[.,]\d+)?/);
  const vorig = telGezien.get(sleutel);
  if (!m || vorig === waarde) return;
  telGezien.set(sleutel, waarde);
  if (rustig()) return;
  if (vorig !== undefined) { // al eens getoond: enkel de veranderde cijfers rollen, de ring schuift mee
    const van = Math.max(0, Math.min(100, parseFloat(String(vorig).replace(',', '.')) || 0)), naar = Math.max(0, Math.min(100, procent || 0)), t0 = performance.now();
    if (/%/.test(waarde)) requestAnimationFrame(function mee(t) { const x = Math.max(0, Math.min(1, (t - t0) / 480)); ring.style.setProperty('--p', van + (naar - van) * (1 - Math.pow(1 - x, 3))); if (x < 1 && ring.isConnected) requestAnimationFrame(mee); });
    return void requestAnimationFrame(() => rol(ring.querySelector('b'), vorig, String(waarde)));
  }
  const b = ring.querySelector('b'), eind = parseFloat(m[0].replace(',', '.')), dec = (m[0].split(/[.,]/)[1] || '').length, p = Math.max(0, Math.min(100, procent || 0));
  const voor = String(waarde).slice(0, m.index), na = String(waarde).slice(m.index + m[0].length), t0 = performance.now(), duur = 700;
  ring.style.setProperty('--p', 0);
  const stap = t => {
    const x = Math.min(1, (t - t0) / duur), e = 1 - Math.pow(1 - x, 3);
    b.textContent = voor + (eind * e).toFixed(dec).replace('.', ',') + na; ring.style.setProperty('--p', p * e);
    if (x < 1 && b.isConnected) requestAnimationFrame(stap); else { b.textContent = waarde; ring.style.setProperty('--p', p); }
  };
  requestAnimationFrame(stap);
}
function heroKaart({ waarde, procent, label, sub, alarm: al, stats }) {
  const ring = el('div', 'ring', el('b', '', waarde), el('small', 'mut', label));
  ring.style.setProperty('--p', Math.max(0, Math.min(100, procent || 0)));
  telOp(ring, waarde, procent);
  return el('section', 'kaart punthero' + (al ? ' a-' + al : ''), ring,
    el('div', 'herozij', el('div', 'herotekst', el('b', '', al ? ALARM[al] : label.charAt(0).toUpperCase() + label.slice(1)), el('span', 'mut', sub)),
      el('div', 'herostats', ...stats.map(([k, w, d]) => el('div', 'stat', el('small', 'mut', k), el('b', '', w), el('small', 'mut', d))))));
}
function puntHero(c, extra) {
  const al = aan('doelen') ? alarm(c.totaal, 50, doelVan('totaal')) : '';
  return heroKaart({ waarde: pct(c.totaal), procent: c.totaal, label: 'totaal', alarm: al, sub: `gemiddelde van ${c.vakken.filter(v => v.totaal !== null).length} vakken`,
    stats: [['Sterkste', pct(c.rang[0]?.totaal), c.rang[0]?.naam || '–'], ['Zwakste', pct(c.rang.at(-1)?.totaal), c.rang.at(-1)?.naam || '–'], extra] });
}

function recenteKaart(titel = 'Recent toegevoegd') {
  const n = nieuwePunten().slice(0, 5); if (!n.length) return null;
  const k = kaart(titel, ...(n.length > 1 ? [kaartenRij(titel, n.map(puntKaart))] : n.map(p => toetsRegel(p, true))));
  k.classList.add('recentkaart'); return k;
}

// ---------- doelen, waarschuwingen en grafieken ----------
const doelen = () => inst.doelen || {};
// Een doel hoort bij de naam van toen; na een hernoeming blijft het gevonden.
const doelSleutel = naam => { const d = doelen().vak || {}; return naam in d ? naam : Object.keys(d).find(o => vakNieuw(vakRegels, o, wieBenIk()) === naam) || naam; };
const doelVak = naam => aan('doelen') ? Number(doelen().vak?.[doelSleutel(naam)]) || null : null;
const doelVan = sleutel => aan('doelen') ? Number(doelen()[sleutel]) || null : null;
const alarmVak = v => aan('doelen') ? alarm(v.totaal, 50, doelVak(v.naam)) : '';
const ALARM = { tekort: 'Tekort', onder: 'Onder doel' };
const getalVeld = (waarde, max, naam) => { const i = el('input'); Object.assign(i, { type: 'number', min: 1, max, step: 'any', inputMode: 'decimal', value: waarde ?? '', ariaLabel: naam }); return i; };
function venster(...inhoud) {
  const d = $('venster');
  delete d.dataset.uitleg;
  delete d.dataset.ophalen;
  d.replaceChildren(...inhoud);
  toonDialoog(d);
}
// Een doel instellen: op het totaal (naam leeg) of op een vak.
function doelVenster(titel, huidig, max, bewaar) {
  const d = $('venster'), i = getalVeld(huidig, max, 'Doel');
  i.placeholder = max === 100 ? 'bv. 70' : 'bv. 14';
  const zet = w => doe(async () => { await bewaar(w); d.close(); teken(); });
  const kop = el('h3', '', titel); kop.id = 'vtitel';
  const form = el('form', '', kop, el('label', '', max === 100 ? 'Doel in %' : 'Doel op 20', i),
    el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer'), huidig && knop('knop stil', () => zet(null), 'Doel wissen')));
  form.onsubmit = e => { e.preventDefault(); zet(Number(i.value) || null); };
  venster(form);
}
const zetDoelVak = naam => w => { const vak = { ...doelen().vak }; const oud = doelSleutel(naam); if (oud !== naam) delete vak[oud]; if (w) vak[naam] = w; else delete vak[naam]; return bewaarInst({ doelen: { ...doelen(), vak } }); };
const zetDoelTotaal = sleutel => w => bewaarInst({ doelen: { ...doelen(), [sleutel]: w } });
// Klein en weggewerkt: in de beheerweergave is er niets in te stellen.
const doelKnop = (huidig, eenheid, open) => BEKIJK || stand('doelen') === 'weg' ? null : !aan('doelen') ? Object.assign(knop('doelknop', null, '◎ Doel: binnenkort'), { disabled: true }) : knop('doelknop', e => { e.stopPropagation(); open(); }, huidig ? `◎ Doel ${getal(huidig)}${eenheid}` : '◎ Doel');

function nodigVenster(v) {
  const d = $('venster'), doel = getalVeld(doelVak(v.naam) || 50, 100, 'Gewenst percentage'), max = getalVeld(20, 1000, 'Toets op hoeveel punten');
  const soort = el('select'); soort.append(new Option('Dagelijks werk', 'DW'), new Option('Proefwerk', 'PW'));
  const uitkomst = el('p', 'uitkomst'); uitkomst.setAttribute('aria-live', 'polite');
  const reken = () => {
    const m = Number(max.value), w = Number(doel.value);
    if (!(m > 0) || !(w > 0)) return uitkomst.replaceChildren('Vul beide getallen in.');
    const toets = { max: m, onderdeel: soort.value, datum: new Date().toISOString().slice(0, 10), periode: periode ? 'semester ' + periode : '' };
    const u = nodigVoor(v.eigen, inst.aandeel, toets, w);
    uitkomst.replaceChildren(...(u.status === 'zeker' ? [el('b', '', 'Je zit goed.'), ` Zelfs met 0/${getal(m)} blijf je op ${pct1(u.laag)}.`]
      : u.status === 'onhaalbaar' ? [el('b', '', 'Niet haalbaar met één toets.'), ` Met ${getal(m)}/${getal(m)} kom je op ${pct1(u.hoog)}.`]
      : [el('b', 'groot', `${getal(u.nodig)}/${getal(m)}`), ` heb je minstens nodig voor ${getal(w)}%.`]));
  };
  for (const i of [doel, max, soort]) i.oninput = i.onchange = reken;
  const kop = el('h3', '', 'Wat moet ik halen?'); kop.id = 'vtitel';
  const form = el('form', '', kop, el('p', 'mut', `${v.naam}: nu ${pct1(v.totaal)}`), el('label', '', 'Volgende toets op', max), keuzeVeld('Soort', soort), el('label', '', 'Ik wil voor dit vak (%)', doel), uitkomst,
    el('div', 'knoppen', knop('knop stil', () => d.close(), 'Sluiten')));
  form.onsubmit = e => e.preventDefault();
  reken();
  venster(form);
}
const pct1 = x => x === null || x === undefined ? '–' : getal(x) + '%';

// Waarschuwingen bovenaan: tik op een vak om het te openen.
function waarschuwing(lijstje) {
  if (!lijstje.length) return null;
  const ernstig = lijstje.some(x => x.alarm === 'tekort');
  return el('div', 'kaart alarmkaart' + (ernstig ? ' ernstig' : ''), el('b', '', ernstig ? '⚠ Let op' : 'Onder je doel'),
    el('div', 'alarmen', ...lijstje.sort((a, b) => (a.alarm === 'tekort' ? 0 : 1) - (b.alarm === 'tekort' ? 0 : 1)).map(x => knop('alarm a-' + x.alarm, x.open, stip(x.naam), el('span', 'naam', x.naam), el('b', '', x.waarde), el('small', '', ALARM[x.alarm].toLowerCase())))));
}
const vakAlarmen = c => c.vakken.filter(alarmVak).map(v => ({ naam: v.naam, waarde: pct(v.totaal), alarm: alarmVak(v),
  open: () => { gekozenVak = v.naam; scherm = 'punten'; teken(); if (smal()) naarDeel('.vakpaneel'); else naarHoogte(0); } }));

// ---------- grafieken ----------
const svgEl = (naam, attr) => { const n = document.createElementNS('http://www.w3.org/2000/svg', naam); for (const [k, v] of Object.entries(attr)) n.setAttribute(k, v); return n; };
function miniLijn(punten, naam) {
  if (!aan('grafieken')) return el('span', 'mini');
  if (punten.length < 2) return el('span', 'mini mut', '–');
  const w = punten.map(p => p.totaal), laag = Math.min(...w), hoog = Math.max(...w), bereik = Math.max(hoog - laag, 8), midden = (hoog + laag) / 2;
  const svg = svgEl('svg', { viewBox: '0 0 60 24', class: 'mini', role: 'img', 'aria-label': `Verloop ${naam}: van ${Math.round(w[0])}% naar ${Math.round(w.at(-1))}%` });
  const xy = w.map((v, i) => [2 + i / (w.length - 1) * 56, 12 - (v - midden) / bereik * 18]);
  svg.style.setProperty('--vk', kleurVan(naam));
  svg.append(svgEl('polyline', { points: xy.map(p => p.join(',')).join(' ') }), svgEl('circle', { cx: xy.at(-1)[0], cy: xy.at(-1)[1], r: 2.2 }));
  return svg;
}
// Evolutie van het totaal. Lijn in een uitrekbare SVG, punten en tekst in HTML zodat ze niet vervormen.
function grafiek(punten, doel) {
  if (punten.length < 2) return el('p', 'mut', 'De grafiek verschijnt zodra er punten van twee verschillende dagen zijn.');
  const w = punten.map(p => p.totaal).concat(doel || []);
  const onder = Math.max(0, Math.floor((Math.min(...w) - 5) / 10) * 10), boven = Math.min(100, Math.ceil((Math.max(...w) + 5) / 10) * 10);
  const t = punten.map(p => Date.parse(p.datum) || 0), van = t[0], tot = t.at(-1);
  const x = i => tot > van ? (t[i] - van) / (tot - van) * 100 : i / (punten.length - 1) * 100, y = v => (boven - v) / (boven - onder) * 100;
  const svg = svgEl('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const lijnpunten = punten.map((p, i) => `${x(i)},${y(p.totaal)}`).join(' ');
  svg.append(svgEl('polygon', { points: `0,100 ${lijnpunten} 100,100`, class: 'vlak' }), svgEl('polyline', { points: lijnpunten, class: 'lijn' }));
  const streep = (v, klas, tekst) => { if (v < onder || v > boven) return null; const s = el('div', 'streep ' + klas, el('small', '', tekst)); s.style.top = y(v) + '%'; return s; };
  const uitleg = el('p', 'mut uitleg');
  const toon = i => { uitleg.replaceChildren(`${kort(punten[i].datum)}: `, el('b', '', pct1(punten[i].totaal))); [...stippen].forEach((s, j) => s.classList.toggle('aan', i === j)); };
  const stippen = punten.map((p, i) => { const k = knop('dot', () => toon(i)); k.style.left = x(i) + '%'; k.style.top = y(p.totaal) + '%'; k.setAttribute('aria-label', `${kort(p.datum)}: ${pct1(p.totaal)}`); k.onpointerenter = () => toon(i); return k; });
  const vlak = el('div', 'gvlak', streep(50, 'helft', '50%'), doel ? streep(doel, 'doel', `doel ${getal(doel)}%`) : null, svg, ...stippen);
  toon(punten.length - 1);
  return el('div', 'grafiek', el('div', 'gbinnen', el('div', 'as', el('span', '', boven + '%'), el('span', '', onder + '%')), vlak),
    el('div', 'as-x mut', el('span', '', kort(punten[0].datum)), el('span', '', kort(punten.at(-1).datum))), uitleg);
}
const totaalVerloop = punten => verloop(punten, l => {
  const per = new Map();
  for (const p of l) { const n = p.vak || 'Zonder vak'; if (!per.has(n)) per.set(n, []); per.get(n).push(p); }
  const t = [...per.values()].map(v => vakTotaal(v, inst.aandeel).totaal).filter(x => x !== null);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
});
const vakVerloop = v => verloop(v.eigen, l => vakTotaal(l, inst.aandeel).totaal);
const totaalKaart = c => onderdeel('grafieken', () => el('section', 'kaart evolutie', el('div', 'rij', el('h3', '', 'Evolutie van je totaal'), el('span', 'rechts', doelKnop(doelVan('totaal'), '%', () => doelVenster('Doel voor je totaal', doelVan('totaal'), 100, zetDoelTotaal('totaal'))))),
  grafiek(totaalVerloop(c.punten), doelVan('totaal'))));

// ---------- hoger onderwijs ----------
const STATUS = { open: 'Nog geen punt', geslaagd: 'Geslaagd', getolereerd: 'Getolereerd', tweedezit: '2e zit', nietgeslaagd: 'Niet geslaagd' };
const hVakken = () => mijnVakken().filter(v => !periode || v.semester === periode || v.semester === 'jaar').sort((a, b) => String(a.semester).localeCompare(String(b.semester)) || a.naam.localeCompare(b.naam, 'nl'));
const punt20 = x => x === null ? '–' : getal(x);
function hKpis() {
  const o = hogerOverzicht(hVakken());
  const a = aan('doelen') ? alarm(o.gemiddelde, 10, doelVan('hoger')) : '';
  return heroKaart({ waarde: o.gemiddelde === null ? '–' : getal(o.gemiddelde), procent: o.gemiddelde === null ? 0 : o.gemiddelde / 20 * 100, label: 'op 20', alarm: a, sub: 'gewogen met studiepunten',
    stats: [['Studiepunten', `${getal(o.spBehaald)}/${getal(o.spTotaal)}`, 'behaald'], ['Rendement', pct(o.rendement), 'met een punt'], ['2e zit', String(o.tweedeZit), o.tweedeZit === 1 ? 'vak' : 'vakken']] });
}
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
    return el('p', 'uitkomst', x > 20 ? `Je doel ${getal(doel)}/20 is niet meer haalbaar met de vakken zonder punt.` : x <= 0 ? `Je doel ${getal(doel)}/20 haal je sowieso.`
      : `Voor ${getal(doel)}/20 heb je op je vakken zonder punt (${getal(spOpen)} SP) gemiddeld ${getal(Math.ceil(x * 10 - 1e-6) / 10)}/20 nodig.`);
  };
  return el('section', 'kaart evolutie', el('div', 'rij', el('h3', '', 'Evolutie van je gemiddelde'), el('span', 'rechts', doelKnop(doel, '/20', () => doelVenster('Doel voor je gemiddelde', doel, 20, zetDoelTotaal('hoger'))))),
    ...delen.map(([n, g]) => el('div', 'hdeel', el('span', '', n), hBalk(g, doel, 'Gemiddelde', alarm(g, 10, doel)), el('b', '', g === null ? '–' : getal(g)))), nodig());
}
function hRij(v) {
  const s = hogerVak(v);
  const al = alarmH(v);
  return knop('item hvak', () => bewerk('hvak', v), stip(v.naam),
    el('span', 'groei', el('b', 'naam', v.naam), el('small', 'mut', [`${getal(s.sp)} SP`, v.semester === 'jaar' ? 'jaarvak' : 'semester ' + v.semester, s.zit2 !== null && `1e zit ${punt20(s.zit1)}`, Number(v.doel) && `doel ${getal(Number(v.doel))}`, al === 'onder' && 'onder doel'].filter(Boolean).join(' · ')), s.punt === null ? null : hBalk(s.punt, Number(v.doel) || null, v.naam, al)),
    el('span', 'hpunt', el('b', '', s.punt === null ? '–' : punt20(s.punt)), el('span', 'label s-' + s.status, STATUS[s.status])));
}
const nieuwVak = () => bewerk('hvak', null, { hoger: true, semester: periode || '1' });
const hLijst = (vakken, niets) => vakken.length ? el('div', 'lijst', ...vakken.map(hRij)) : leeg(niets);
function hogerPunten() {
  const vakken = hVakken();
  if (!vakken.length) return [el('div', 'kaart', el('h3', '', 'Nog geen vakken'), el('p', '', 'Voeg je vakken toe met hun studiepunten. Een punt vul je in zodra je het kent.'), knop('knop', nieuwVak, '+ Vak'))];
  return [waarschuwing(hAlarmen(vakken)), hKpis(), onderdeel('grafieken', () => hEvolutie(vakken, doelVan('hoger'))), kaart('Mijn vakken', hLijst(vakken, ''))];
}

// ---------- schermen ----------
const agenda = () => lijst('agenda').filter(e => e.van).sort((a, b) => new Date(a.van) - new Date(b.van));
// Loopt een item over meerdere dagen (bv. een vakantie), dan hoort het bij elke dag.
const opDag = (e, d) => { const begin = dag0(e.van), eind = e.tot ? dag0(new Date(new Date(e.tot) - 1)) : begin; return d >= begin && d <= (eind > begin ? eind : begin); };
const takenOpen = () => zichtbareAgenda().filter(e => e.soort === 'taak' && dag0(e.van) >= dag0(new Date()));
function taakKaart(e) {
  const d = new Date(e.van), over = Math.round((dag0(d) - dag0(new Date())) / 864e5);
  const vink = el('input'); Object.assign(vink, { type: 'checkbox', checked: !!e.klaar, ariaLabel: 'Afgewerkt' });
  vink.onchange = () => { const klaar = vink.checked; if (klaar) deeltjes(...middenVan(vink)); doe(async () => { await bewaarItem('agenda', e.rij, e.rij.bron ? { klaar } : { ...e.rij.eigen, klaar }); await noteerTaak(e, klaar); teken(); if (klaar) toast('Afgewerkt.', () => doe(async () => { await bewaarItem('agenda', e.rij, e.rij.bron ? { klaar: false } : { ...e.rij.eigen, klaar: false }); await noteerTaak(e, false); })); }); };
  const k = el('div', 'kaart taak' + (e.klaar ? ' klaar' : ''), vink, el('div', 'groei', el('b', 'naam', [e.vak, e.naam].filter(Boolean).join(' · ') || 'Taak'), el('div', 'mut', lang(d))),
    el('span', 'label' + (over < 3 && !e.klaar ? ' dringend' : ''), over < 0 ? 'voorbij' : over === 0 ? 'vandaag' : over === 1 ? 'morgen' : `${over} dagen`), meerKnop(() => taakActies(e), e.naam));
  metMenu(k, () => taakActies(e)); metOpen(k, 'a' + e.id, () => detailItem(e));
  if (e.rij?.id !== undefined) k.dataset.flip = 'k' + e.rij.id;
  return ligtVast(e) ? klikbaar(k, () => detailItem(e)) : k;
}
const lesBlok = e => { const b = el('div', 'les', el('div', 'rij', el('small', '', e.heleDag ? 'hele dag' : uur(e.van) + (e.tot ? ' – ' + uur(e.tot) : '')), pen('agenda', e)), el('b', 'naam', echtExamen(e) ? examenTitel(e) : e.vak || e.naam || e.type || 'Activiteit'), el('small', '', [e.leerkracht, e.lokaal, e.vak && e.naam].filter(Boolean).join(' · '))); b.style.borderLeftColor = kleurVan(e.vak || e.naam); return ligtVast(e) ? klikbaar(b, () => detailItem(e)) : b; };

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
  const alles = zichtbareAgenda(), periodes = vrijPeriodes();
  // Een hele vrije dag komt als label boven de dag, niet als los blokje.
  return [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(start); d.setDate(d.getDate() + i); return { d, i, vrij: vrijOp(d, periodes), items: alles.filter(e => opDag(e, d) && !(isVrijItem(e) && (e.heleDag || !metDuur(e)))) }; })
    .filter(x => x.i < 5 || x.items.some(e => +dag0(e.van) === +x.d)).map(x => ({ ...x, blokken: dagBlokken(x.items) }));
};
const losseItems = ({ items, blokken }) => { const geplaatst = new Set(blokken.flatMap(b => [...b.alle, ...b.taken])); return items.filter(e => !geplaatst.has(e) && !metDuur(e)); };
// De lesuren van de school: de begin- en eindtijden die het vaakst voorkomen.
function lesuren() {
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
// In welke rij hoort een blok: een lesuur, of ervoor of erna.
function uurVan(uren, m) {
  if (!uren.length || m < uren[0].van - 10) return 'voor';
  if (m >= uren.at(-1).tot - 5) return 'na';
  return uren.findLastIndex(u => u.van <= m + 10);
}
const pauzeNa = (uren, i) => { const a = uren[i], b = uren[i + 1]; return b && b.van - a.tot >= 10 ? { van: a.tot, tot: b.van, naam: b.van - a.tot >= 40 ? 'Middagpauze' : 'Speeltijd' } : null; };
const nuMin = () => minuten(new Date());
const isVandaag = d => +d === +dag0(new Date());
const ICOON = {
  pen: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  taak: 'M9 4h6v3H9zM8 5H6v16h12V5h-2M9 12h6M9 16h4', toets: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3', meebrengen: 'M6 9a6 6 0 0 1 12 0v12H6zM9 9h6M9 15h6',
  'to-do': 'M4 12l5 5L20 6', pauze: 'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a2.5 2.5 0 0 1 0 5h-2M8 2v3M12 2v3'
};
function icoon(naam) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ic'); p.setAttribute('d', ICOON[naam]); s.append(p);
  return s;
}
const titelTaak = t => t.naam || t.type || soortTaak(t);
// Taak, toets of meebrengen op een tegel: in een volle kleur, zodat het meteen opvalt.
function itemChip(t) {
  const soort = soortTaak(t), k = knop('ichip ' + soort.toLowerCase() + (t.klaar ? ' af' : ''), e => { e.stopPropagation(); detailItem(t); },
    icoon(soort.toLowerCase()), el('span', '', el('b', '', soort + ': '), titelTaak(t)));
  k.title = `${soort}: ${titelTaak(t)}`; metOpen(k, 'a' + t.id, () => detailItem(t));
  return k;
}
const chip = e => {
  const examen = alsExamen(e, aan('examens') ? examenPeriodes() : []);
  if (e.soort === 'taak' && !examen) return itemChip(e);
  const c = knop('dagchip' + (examen ? ' examenchip' : ''), () => detailItem(e), examen ? examenTitel(e) : [e.vak, e.naam].filter(Boolean).join(' · ') || 'Activiteit'); c.title = c.textContent; metOpen(c, 'a' + e.id, () => detailItem(e));
  if (examen) c.style.setProperty('--vk', kleurVan(e.vak || e.naam));
  return c;
};
const zetKlaar = (t, naar) => t.groepTaak ? grKlaar(t) : doe(async () => { const klaar = naar ?? !t.klaar; await bewaarItem('agenda', t.rij, t.rij.bron ? { klaar } : { ...t.rij.eigen, klaar }); await noteerTaak(t, klaar); teken(); if (klaar) toast('Afgewerkt.', () => zetKlaar(t, false)); });

// ---------- meer info over een les of item (zoals in Krijt) ----------
const volDatum = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });
const tijdvak = e => e.heleDag ? 'hele dag' : uur(e.van) + (metDuur(e) ? '–' + uur(e.tot) : '');
function detailVenster(kopTekst, kleur, onder, gegevens, extra, knoppen, sleutel) {
  const d = $('venster'), punt = el('i', 'stip'); punt.style.background = kleur;
  const kop = el('h3', 'detailkop', punt, kopTekst); kop.id = 'vtitel';
  const rijen = gegevens.filter(([, v]) => v);
  delete d.dataset.uitleg;
  delete d.dataset.ophalen;
  const buren = ladeBuren(sleutel);
  const pijl = (t, naar, naam) => { const k = knop('ladeknop', () => naar && naar._open(), ikoon(t)); k.setAttribute('aria-label', naam); k.dataset.stap = naam; k.disabled = !naar; return k; };
  const weg = knop('ladeknop', () => d.close(), ikoon('M6 6l12 12M18 6L6 18')); weg.setAttribute('aria-label', 'Sluiten');
  const kopBalk = el('div', 'ladekop', kop, buren ? pijl('M6 15l6-6 6 6', buren.vorige, 'Vorige') : null, buren ? pijl('M6 9l6 6 6-6', buren.volgende, 'Volgende') : null, weg);
  d.replaceChildren(el('div', '', kopBalk, el('p', 'mut', onder),
    rijen.length ? el('dl', 'gegevens', ...rijen.flatMap(([n, v]) => [el('dt', '', n), el('dd', '', v)])) : null,
    extra, knoppen.some(Boolean) ? el('div', 'knoppen', ...knoppen) : null));
  toonDialoog(d, true); d.scrollTop = 0;
  merkOpen(sleutel);
}
const wijzigKnop = e => { const fout = e.rij?.bron && !BEKIJK; return knop(fout ? 'meldklein' : 'knop stil', () => { $('venster').close(); bewerk('agenda', e); }, fout ? '⚑ Fout melden' : '✎ Aanpassen'); };
function detailItem(e) {
  const examen = alsExamen(e, aan('examens') ? examenPeriodes() : []);
  const taak = e.soort === 'taak' && !examen, soort = examen ? 'Examen' : taak ? soortTaak(e) : ['Afspraak', 'Algemeen', 'Activiteit', 'Vrije dag'].includes(e.type) ? e.type : 'Activiteit';
  // Loopt het over meerdere dagen (vakantie, proefwerken), toon dan van wanneer tot wanneer.
  const laatste = e.tot && dag0(new Date(new Date(e.tot) - 1));
  const wanneerTekst = laatste > dag0(e.van) ? `${volDatum(e.van)} t.e.m. ${volDatum(laatste)}` : `${volDatum(e.van)} · ${tijdvak(e)}`;
  detailVenster(examen ? examenTitel(e) : taak ? `${soort}: ${titelTaak(e)}` : e.naam || e.vak || soort, kleurVan(e.vak || e.naam), wanneerTekst,
    [['Vak', e.vak], ['Leerkracht', e.leerkracht], ['Lokaal', e.lokaal], ['Status', taak && (e.klaar ? 'Afgewerkt' : 'Nog te maken')], ['Geleerd', taak && geleerdVoor(e.id) && duurTekst(geleerdVoor(e.id))]], null,
    [taak ? knop('knop', () => { $('venster').close(); zetKlaar(e); }, e.klaar ? 'Toch niet af' : '✓ Afgewerkt') : null,
      taak && !e.klaar && !BEKIJK && aan('focus') && !timer() ? knop('knop stil', () => { $('venster').close(); zetKeuze({ voor: 't:' + e.id }); scherm = 'focus'; teken(); naarHoogte(0); }, '⏱ Focus hierop') : null, wijzigKnop(e)].filter(Boolean), 'a' + e.id);
}
function detailLes(b, nr) {
  const e = b.les, uniek = sleutel => [...new Set(b.alle.map(x => x[sleutel]).filter(Boolean))].join(', ');
  detailVenster(e.vak || e.naam || 'Activiteit', kleurVan(e.vak || e.naam), `${volDatum(e.van)} · ${nr ? nr + 'e uur · ' : ''}${uur(e.van)}–${klok(b.tot)}`,
    [['Onderwerp', e.vak && uniek('naam')], ['Leerkracht', uniek('leerkracht')], ['Lokaal', uniek('lokaal')]],
    b.taken.length ? el('div', 'detailtaken', el('h4', '', 'Taken en toetsen'), ...b.taken.map(t => taakRegel(t, false))) : null,
    [wijzigKnop(e)], 'l' + e.id);
}

function taakRegel(t, metVak) {
  const vink = knop('vink' + (t.klaar ? ' aan' : ''), async () => {
    const rij = vink.closest('.ptaak'), inLijst = !!rij?.closest('.takenlijst');
    if (!t.klaar) deeltjes(...middenVan(vink));
    if (!t.klaar && inLijst && !toonAf) await uitRij(rij);
    if ($('venster').open) $('venster').close(); zetKlaar(t);
  }, '✓'); vink.title = t.klaar ? 'Toch nog niet af' : 'Afvinken'; vink.setAttribute('aria-label', vink.title);
  const soort = soortTaak(t);
  const rij = el('div', 'ptaak ' + soort.toLowerCase() + (t.klaar ? ' af' : ''), vink,
    knop('ptekst', () => detailItem(t), el('b', '', soort + (metVak && t.vak ? ' · ' + t.vak : '')), el('span', '', t.naam || t.type || soort)), meerKnop(() => taakActies(t), t.naam));
  metMenu(rij, () => taakActies(t)); metOpen(rij, 'a' + t.id, () => detailItem(t));
  if (t.rij?.id !== undefined) rij.dataset.flip = 'p' + t.rij.id;
  return rij;
}
// Pauze binnen een examen ('Pauze 10:05–10:20' in de naam of beschrijving), getekend zoals in Krijt.
const examenPauzes = e => [...`${e.naam || ''}\n${e.beschrijving || ''}`.matchAll(/pauze\D{0,8}?(\d{1,2})[:u.](\d\d)\s*(?:[-–]|tot)\s*(\d{1,2})[:u.](\d\d)/gi)]
  .map(m => ({ van: m[1] * 60 + +m[2], tot: m[3] * 60 + +m[4] })).filter((p, i, l) => p.tot > p.van && l.findIndex(q => q.van === p.van) === i);
const zonderPauze = t => String(t || '').replace(/[,;·-]?\s*pauze\D{0,8}?\d{1,2}[:u.]\d\d\s*(?:[-–]|tot)\s*\d{1,2}[:u.]\d\d/gi, '').trim();
// De band komt op de hoogte van dat uur: gemeten aan de urenkolom ernaast.
function plaatsPauzes(tegelEl, b) {
  const banden = tegelEl.querySelectorAll('.xpauze'), vak = tegelEl.closest('.rooster, .dagrij');
  if (!vak || !tegelEl.offsetHeight) return;
  const t = tegelEl.getBoundingClientRect(), cellen = [...vak.querySelectorAll('[data-van]')]
    .map(c => ({ van: +c.dataset.van, tot: +c.dataset.tot, r: c.getBoundingClientRect() })).sort((a, c) => a.van - c.van);
  const y = (min, eind) => {
    const c = cellen.find(c => eind ? min > c.van && min <= c.tot : min >= c.van && min < c.tot);
    return c ? c.r.top + (min - c.van) / (c.tot - c.van) * c.r.height - t.top : (min - b.van) / (b.tot - b.van) * t.height;
  };
  vak.querySelectorAll(`.pauzelijn[data-bron="${tegelEl.dataset.id}"]`).forEach(x => x.remove());
  for (const band of banden) {
    const boven = y(+band.dataset.p), hoog = Math.max(18, y(+band.dataset.q, true) - boven);
    band.style.top = boven - 2 + 'px'; band.style.height = hoog + 'px'; band.hidden = false;
    // De pauze loopt door over heel de rij, ook langs lege en vrije dagen.
    const v = vak.getBoundingClientRect(), r = band.getBoundingClientRect();
    if (getComputedStyle(vak).position === 'static') vak.style.position = 'relative';
    // Alleen de vrije stukken: de lijn loopt nooit over een tegel.
    const gaten = [...vak.querySelectorAll('.pk, .vrijvak, [data-van]')].map(p => p.getBoundingClientRect())
      .filter(p => p.bottom > r.top + 1 && p.top < r.bottom - 1).sort((m, n) => m.left - n.left);
    let x = v.left; const stukken = [];
    for (const p of gaten) { if (p.left > x + 2) stukken.push([x, p.left]); x = Math.max(x, p.right); }
    if (v.right > x + 2) stukken.push([x, v.right]);
    // Zelfde opbouw als de andere pauzes: een cel per dag, met streepje ertussen.
    const kolommen = [...new Set([...vak.querySelectorAll('.pauzevak')].map(c => Math.round(c.getBoundingClientRect().left)))].sort((m, n) => m - n);
    const cellen2 = [];
    for (const [l, rr] of stukken) {
      // Randen die vlak bij een kolomlijn liggen sluiten er netjes op aan.
      const klik = b => { const k = kolommen.find(k => Math.abs(k - b) <= 14); return k === undefined ? b : k; };
      const sn = [klik(l), ...kolommen.filter(k => k > l + 2 && k < rr - 2), klik(rr)];
      for (let i = 0; i < sn.length - 1; i++) cellen2.push([sn[i], sn[i + 1]]);
    }
    for (const [l, rr] of cellen2) {
      const lijn = el('span', 'pauzelijn pauzevak'); lijn.dataset.bron = tegelEl.dataset.id;
      Object.assign(lijn.style, { top: r.top - v.top + vak.scrollTop - 1 + 'px', height: r.height + 1 + 'px', left: l - v.left + 'px', right: 'auto', width: rr - l + 'px' });
      vak.append(lijn);
    }
  }
}
// Lesblok zoals in Krijt: vak in zijn kleur, onderwerp, leerkracht en lokaal, taken eronder.
function tegel(b, { nr, chevron } = {}) {
  const e = b.les;
  if (!e) return el('div', 'losblok', ...b.taken.map(itemChip));
  const k = el('div', 'pk'); k.dataset.id = 'p' + Math.random().toString(36).slice(2, 8);
  k.style.setProperty('--vk', kleurVan(e.vak || e.naam));
  const uniek = sleutel => [...new Set(b.alle.map(x => x[sleutel]).filter(Boolean))].join(', ');
  const waar = [uniek('leerkracht'), uniek('lokaal')].filter(Boolean).join(' · ');
  if (b.examen) {
    // Zoals in Krijt: een omrande tegel in de kleur van het vak, met uur en lokaal.
    k.className = 'pk examentegel';
    k.append(knop('pinfo', () => detailItem(e), el('b', 'pvak', examenTitel(e)),
      el('small', 'pwaar', [`${klok(b.van)}–${klok(b.tot)}`, uniek('lokaal')].filter(Boolean).join(' · ')),
      e.vak && zonderPauze(e.naam) && !EXAMENLES.test(e.naam) ? el('span', 'ponderwerp', zonderPauze(e.naam)) : null));
    const pauzes = examenPauzes(e).filter(p => p.van > b.van && p.tot < b.tot);
    for (const p of pauzes) {
      const band = el('span', 'xpauze', el('b', '', `Pauze ${klok(p.van)}–${klok(p.tot)}`));
      band.dataset.p = p.van; band.dataset.q = p.tot; band.hidden = true; band.setAttribute('aria-hidden', 'true'); k.append(band);
    }
    if (pauzes.length) new ResizeObserver(() => plaatsPauzes(k, b)).observe(k);
  } else if (b.afspraak) {
    // Dezelfde tegel als een examen.
    k.className = 'pk examentegel afspraak';
    k.append(knop('pinfo', () => detailItem(e), el('b', 'pvak', e.naam || e.vak || e.type || 'Activiteit'),
      el('small', 'pwaar', [e.tot ? `${klok(b.van)}–${klok(b.tot)}` : klok(b.van), uniek('lokaal')].filter(Boolean).join(' · '))));
  } else metOpen(k, 'l' + b.les.id, () => detailLes(b, nr)).append(knop('pinfo', () => detailLes(b, nr),
    el('b', 'pvak', e.vak || e.naam || e.type || 'Activiteit'),
    e.vak && e.naam ? el('span', 'ponderwerp', e.naam) : null,
    waar ? el('small', 'pwaar', waar) : null));
  if (b.taken.length) k.append(el('div', 'ichips', ...b.taken.map(itemChip)));
  if (chevron) k.append(el('i', 'verder', '›'));
  return k;
}
// Vallen er lessen en een activiteit samen, dan staan ze naast elkaar in een eigen baan.
const uurEind = (uren, b, s, fijn) => {
  if (typeof s !== 'number') return s;
  let t = Math.floor(s); while (uren[t + 1] && uren[t + 1].van < b.tot - 5) t++;
  // Eindigt het midden in een pauze, dan eindigt de tegel in de pauzerij (t + .5).
  const p = fijn && pauzeNa(uren, t);
  return p && b.tot > p.van + 5 && b.tot <= p.tot - 5 ? t + .5 : t;
};
// Een activiteit die in een pauze begint, begint in de pauzerij (i + .5) en niet bij het lesuur ervoor.
const zijStart = (uren, m) => { const s = uurVan(uren, m); if (typeof s !== 'number') return s; const p = pauzeNa(uren, s); return p && m >= p.van && m < p.tot - 10 ? s + .5 : s; };
function zijGroepen(blokken, uren, fijn = false) {
  const alle = blokken.map(b => { const s = fijn && b.afspraak ? zijStart(uren, b.van) : uurVan(uren, b.van); return { b, s, t: uurEind(uren, b, s, fijn) }; }), klaar = new Set(), uit = [];
  for (const a of alle.filter(x => x.b.afspraak)) {
    if (klaar.has(a)) continue;
    const groep = [a]; let van = a.s, tot = a.t, meer = true;
    while (meer) {
      meer = false;
      for (const x of alle) {
        if (groep.includes(x) || (typeof van === 'number' ? typeof x.s !== 'number' || x.s > tot || x.t < van : x.s !== van)) continue;
        groep.push(x); meer = true;
        if (typeof van === 'number') { van = Math.min(van, x.s); tot = Math.max(tot, x.t); }
      }
    }
    if (groep.length < 2) continue;
    // Baan 0 voor de lessen; elke activiteit krijgt de eerste vrije baan ernaast.
    const basis = groep.some(x => !x.b.afspraak) ? 1 : 0, einde = [];
    for (const x of groep.slice().sort((p, q) => p.b.van - q.b.van)) {
      klaar.add(x);
      if (!x.b.afspraak) { x.baan = 0; continue; }
      let i = basis; while (einde[i] > x.b.van) i++;
      einde[i] = x.b.tot; x.baan = i;
    }
    uit.push({ van, tot, leden: groep, banen: 1 + Math.max(...groep.map(x => x.baan)) });
  }
  return uit;
}
// Eén cel per baan en beginuur.
function zijCellen(groep, plaats, nr) {
  const cellen = new Map();
  for (const x of groep.leden) {
    const sleutel = `${x.baan}|${x.s}`;
    if (!cellen.has(sleutel)) { const c = el('div', 'zcel'); c.dataset.baan = x.baan; plaats(c, x); cellen.set(sleutel, c); }
    cellen.get(sleutel).append(tegel(x.b, { nr: nr(x.s) }));
  }
  return [...cellen.values()];
}
// Enkel de tegel onder de muis wordt groter en schuift over zijn buur; de rest blijft staan.
// Op een aanraakscherm: eerste tik vergroot, tweede tik opent.
function groeit(vak, banen) {
  vak.style.gridTemplateColumns = (vak.classList.contains('dagrij') ? '46px ' : '') + Array(banen).fill('minmax(0, 1fr)').join(' ');
  let actief = null;
  const rust = () => {
    if (!actief) return;
    const c = actief.parentElement;
    actief.classList.remove('groot'); c.classList.remove('boven'); c.style.height = '';
    for (const p of ['left', 'top', 'width', 'min-height']) actief.style.removeProperty(p);
    actief = null;
  };
  const groot = k => {
    if (k === actief) return;
    rust();
    if (!k) return;
    const c = k.parentElement, gat = parseFloat(getComputedStyle(vak).columnGap) || 0, breed = c.offsetWidth, boven = k.offsetTop, hoog = k.offsetHeight;
    c.style.height = c.offsetHeight + 'px';
    k.style.setProperty('--w0', breed + 'px');
    Object.assign(k.style, { left: `${-c.dataset.baan * (breed + gat)}px`, top: `${boven}px`, width: `${banen * breed + (banen - 1) * gat}px`, minHeight: `${hoog}px` });
    k.classList.add('groot'); c.classList.add('boven'); actief = k;
  };
  // De muis kiest op de vaste plaats van elke tegel, ook als die onder een vergrote tegel ligt.
  const onder = e => {
    const binnen = (n, x) => { const r = n.getBoundingClientRect(); return e.clientY >= r.top && e.clientY <= r.bottom && (!x || (e.clientX >= r.left && e.clientX <= r.right)); };
    const c = [...vak.querySelectorAll('.zcel')].find(n => binnen(n, true));
    if (c) return [...c.children].find(k => k !== actief && binnen(k)) || (actief && actief.parentElement === c ? actief : c.firstElementChild);
    return e.target.closest('.pk') === actief ? actief : null;
  };
  vak.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') groot(onder(e)); });
  vak.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') rust(); });
  vak.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) groot(e.target.closest('.zcel > .pk')); });
  vak.addEventListener('focusout', e => { if (!vak.contains(e.relatedTarget)) rust(); });
  vak.addEventListener('click', e => {
    if (matchMedia('(hover: hover)').matches) return;
    const k = e.target.closest('.zcel > .pk');
    if (!k) return rust();
    if (k === actief) return;
    e.preventDefault(); e.stopPropagation(); groot(k);
  }, true);
}
function nuLijn(u) {
  const lijn = el('div', 'nulijn', el('i'), el('span'), el('b', '', klok(nuMin())));
  lijn.style.top = `${Math.min(96, Math.max(4, (nuMin() - u.van) / (u.tot - u.van) * 100))}%`;
  lijn.setAttribute('aria-hidden', 'true');
  return lijn;
}
const uurCel = (boven, onder, rood) => el('div', 'moment' + (rood ? ' nu' : ''), el('b', '', boven), el('span', '', onder));
const tijdvan = (node, van, tot) => { node.dataset.van = van; node.dataset.tot = tot; return node; };
function rooster(start) {
  const dagen = dagenVan(start), uren = lesuren(), m = nuMin(), ditWeek = dagen.some(x => isVandaag(x.d));
  const raster = el('div', 'rooster');
  raster.style.gridTemplateColumns = `64px ${dagen.map(() => 'minmax(0, 1fr)').join(' ')}`;
  const zet = (node, kolom, rij) => { node.style.gridColumn = kolom; node.style.gridRow = rij; raster.append(node); };
  zet(el('div', 'hoek'), 1, 1);
  dagen.forEach((x, i) => { const los = losseItems(x);
    zet(el('div', 'dagkop' + (isVandaag(x.d) ? ' vandaag' : ''), el('small', '', x.d.toLocaleDateString('nl-BE', { weekday: 'short' })),
      el('b', '', x.d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })), x.vrij ? vrijePil(x.vrij) : null, ...los.map(chip)), i + 2, 1); });
  // De rijen: wat voor de lessen valt, de lesuren met hun pauzes, en wat erna komt.
  const startVan = b => b.afspraak ? zijStart(uren, b.van) : uurVan(uren, b.van);
  const heeft = soort => dagen.some(x => x.blokken.some(b => uurVan(uren, b.van) === soort));
  const rijen = [];
  if (heeft('voor')) rijen.push({ soort: 'voor' });
  uren.forEach((u, i) => { rijen.push({ soort: i, u }); const p = pauzeNa(uren, i); if (p) rijen.push({ soort: 'pauze', p }); });
  if (heeft('na')) rijen.push({ soort: 'na' });
  const rijNr = i => typeof i === 'number' && !Number.isInteger(i) ? rijen.findIndex(r => r.soort === Math.floor(i)) + 3 : rijen.findIndex(r => r.soort === i) + 2;
  const bedekt = new Set();
  dagen.forEach((x, k) => {
    // Vakantie zonder iets in het rooster: één vlak over de hele dag.
    if (x.vrij && rijen.length && !x.blokken.some(b => typeof uurVan(uren, b.van) === 'number')) {
      // Staat er iets voor of na school, dan loopt het vlak enkel over de lesuren.
      const vanaf = x.blokken.length ? rijen.findIndex(r => r.soort === 0) : 0, tem = x.blokken.length ? rijen.findIndex(r => r.soort === uren.length - 1) : rijen.length - 1;
      if (vanaf >= 0) {
        rijen.slice(vanaf, tem + 1).forEach((r, i) => { bedekt.add(`${k}|${r.soort}`); if (r.soort === 'pauze') bedekt.add(`${k}|p${vanaf + i}`); });
        zet(el('div', 'vrijvak', el('b', '', x.vrij.naam), el('small', 'mut', 'geen lessen')), k + 2, `${vanaf + 2} / ${tem + 3}`);
      }
    }
    const in_ = s => x.blokken.filter(b => startVan(b) === s), groepen = zijGroepen(x.blokken, uren, true);
    rijen.forEach((r, ri) => {
      const pr = r.soort === 'pauze', sleutel = pr ? rijen[ri - 1].soort + .5 : r.soort;
      // Een pauzerij telt enkel mee als er iets in de pauze begint.
      if (pr && (bedekt.has(`${k}|p${ri}`) || !x.blokken.some(b => startVan(b) === sleutel))) return;
      if (!pr && bedekt.has(`${k}|${r.soort}`)) return;
      const groep = groepen.find(g => g.van === sleutel);
      if (groep) {
        const laatste = rijNr(groep.tot), eerste = ri + 2, rij = s => rijNr(s) - eerste + 1;
        const vak = el('div', 'zij' + (isVandaag(x.d) ? ' vandaag' : ''));
        if (typeof groep.van === 'number') { for (let i = Math.floor(groep.van) + 1; i <= groep.tot; i++) bedekt.add(`${k}|${i}`); for (let q = ri; q <= laatste - 2; q++) if (rijen[q].soort === 'pauze') bedekt.add(`${k}|p${q}`); }
        vak.append(...zijCellen(groep, (c, l) => { c.style.gridColumn = l.baan + 1; c.style.gridRow = `${rij(l.s)} / ${rij(l.t) + 1}`; }, s => uren[s]?.nr));
        groeit(vak, groep.banen);
        const nuRij = isVandaag(x.d) && rijen.findIndex((q, i) => i >= ri && i <= laatste - 2 && q.u && m >= q.u.van && m < q.u.tot);
        if (nuRij !== false && nuRij >= 0) { const l = el('div', 'znu', nuLijn(rijen[nuRij].u)); l.style.gridColumn = '1 / -1'; l.style.gridRow = nuRij - ri + 1; vak.append(l); }
        zet(vak, k + 2, `${eerste} / ${laatste + 1}`);
        return;
      }
      const hier = in_(sleutel);
      // Een blokuur loopt door over de volgende lesuren, als daar niets anders staat.
      let tot = pr ? Math.floor(sleutel) : r.soort;
      if (typeof tot === 'number') {
        const einde = Math.max(0, ...hier.map(b => b.tot));
        while (uren[tot + 1] && uren[tot + 1].van < einde - 5 && !in_(tot + 1).length) { tot++; bedekt.add(`${k}|${tot}`); }
      }
      const nuHier = r.u && isVandaag(x.d) && m >= r.u.van && m < r.u.tot, verder = pr ? tot > Math.floor(sleutel) : tot !== r.soort;
      if (pr) bedekt.add(`${k}|p${ri}`);
      zet(el('div', 'vakje' + (isVandaag(x.d) ? ' vandaag' : ''), nuHier ? nuLijn({ van: r.u.van, tot: uren[tot]?.tot ?? r.u.tot }) : null, ...hier.map(b => tegel(b, { nr: r.u?.nr }))), k + 2, verder ? `${ri + 2} / ${rijNr(tot) + 1}` : ri + 2);
    });
  });
  rijen.forEach((r, ri) => {
    if (r.soort === 'pauze') {
      const bezig = ditWeek && m >= r.p.van && m < r.p.tot;
      const links = el('div', 'pauzetijd' + (bezig ? ' nu' : ''), icoon('pauze'), klok(r.p.van)); links.title = `${r.p.naam} ${klok(r.p.van)}–${klok(r.p.tot)}`;
      zet(tijdvan(links, r.p.van, r.p.tot), 1, ri + 2);
      dagen.forEach((x, k) => { const vak = el('div', 'pauzevak' + (bezig && isVandaag(x.d) ? ' nu' : '')); vak.title = links.title; if (!bedekt.has(`${k}|${r.p ? uurVan(uren, r.p.tot) : ''}`) && !bedekt.has(`${k}|p${ri}`)) zet(vak, k + 2, ri + 2); });
    } else if (r.u) {
      const nu = ditWeek && m >= r.u.van && m < r.u.tot;
      zet(tijdvan(uurCel(klok(r.u.van), nu ? 'nu' : `${r.u.nr}e`, nu), r.u.van, r.u.tot), 1, ri + 2);
    } else zet(uurCel(r.soort === 'voor' ? 'Voor' : 'Na', 'de les'), 1, ri + 2);
  });
  if (!rijen.length) zet(leeg('Niets in deze week.'), '1 / -1', 2);
  const kader = el('div', 'rooster-kader', raster);
  kader.dataset.week = week;
  return el('div', 'agenda-vlak', kader);
}
// Bolletjes onder elke dag: één per ding dat nog open staat, met een eigen kleur per soort.
const STIPSOORT = ['toets', 'taak', 'meebrengen', 'to-do'], STIPNAAM = { toets: 'Toets', taak: 'Taak', meebrengen: 'Meebrengen', 'to-do': 'To-do' };
const dagSoorten = (items, periodes) => [...new Map(items.filter(e => !e.klaar && (e.soort === 'taak' || alsExamen(e, periodes))).map(e => [e.soort === 'taak' ? e.id : 'ex' + (e.vak || e.id), e])).values()]
  .map(e => alsExamen(e, periodes) ? 'toets' : soortTaak(e).toLowerCase());
// Hoogstens vier: eerst van elke soort één, zodat geen enkele soort wegvalt.
function kiesStippen(l) {
  const uit = STIPSOORT.filter(t => l.includes(t)), rest = [...l]; uit.forEach(t => rest.splice(rest.indexOf(t), 1));
  return [...uit, ...rest].slice(0, 4).sort((p, q) => STIPSOORT.indexOf(p) - STIPSOORT.indexOf(q));
}
let dagNr = null, schuif = 0; // gekozen dag van de week op gsm; schuif = richting van de animatie
function dagBeeld() {
  if (dagNr === null) {
    const nu = (new Date().getDay() + 6) % 7;
    // In het weekend meteen de maandag die komt.
    if (week === 0 && nu > 4 && !dagenVan(weekStart()).some(x => x.i === nu)) { week = 1; dagNr = 0; teken(); } else dagNr = week === 0 ? nu : 0;
  }
  const dagen = dagenVan(weekStart()), x = dagen.find(d => d.i === dagNr) || dagen[0];
  dagNr = x.i;
  const stap = s => {
    const j = dagen.indexOf(x) + s;
    if (j >= 0 && j < dagen.length) dagNr = dagen[j].i; else { week += s; dagNr = s > 0 ? 0 : 4; }
    schuif = s; teken();
  };
  const periodes = aan('examens') ? examenPeriodes() : [];
  for (const d of dagen) d.stip = dagSoorten(d.items, periodes);
  const keuze = el('div', 'dagkeuze', ...dagen.map(d => {
    const k = knop((d === x ? 'aan' : '') + (+d.d === +dag0(new Date()) ? ' vandaag' : ''), () => { schuif = Math.sign(d.i - dagNr); dagNr = d.i; teken(); },
      el('small', '', d.d.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', d.d.getDate()),
      el('span', 'dagstippen', ...kiesStippen(d.stip).map(t => el('i', 'dagstip st-' + t))));
    k.setAttribute('aria-pressed', d === x);
    k.setAttribute('aria-label', [lang(d.d), ...STIPSOORT.filter(t => d.stip.includes(t)).map(t => `${d.stip.filter(s => s === t).length} × ${STIPNAAM[t]}`)].join(', '));
    return k;
  }));
  const los = losseItems(x), uren = lesuren(), m = nuMin(), vandaag = isVandaag(x.d);
  const rijen = [];
  let vorige = -1;
  const groepen = zijGroepen(x.blokken, uren), inGroep = new Set(groepen.flatMap(g => g.leden.map(l => l.b))), gehad = new Set();
  for (const b of x.blokken) {
    const groep = inGroep.has(b) ? groepen.find(g => g.leden.some(l => l.b === b)) : null;
    if (groep && gehad.has(groep)) continue;
    const s = groep ? groep.van : uurVan(uren, b.van), u = typeof s === 'number' ? uren[s] : null;
    if (u && vorige >= 0) for (let i = vorige; i < s; i++) { const p = pauzeNa(uren, i); if (p) {
      const bezig = vandaag && m >= p.van && m < p.tot;
      rijen.push(el('div', 'pauzebalk' + (bezig ? ' nu' : ''), icoon('pauze'), el('b', '', p.naam), el('span', '', `${klok(p.van)}–${klok(p.tot)}`), bezig ? el('span', 'nutekst', 'Nu · ' + klok(m)) : null));
    } }
    if (groep) {
      gehad.add(groep);
      const vak = el('div', 'dagrij zij'), rij = new Map(), hoogtes = [];
      for (let i = s; u && i <= groep.tot; i++) {
        const nuUur = vandaag && m >= uren[i].van && m < uren[i].tot;
        const tijd = tijdvan(uurCel(klok(uren[i].van), nuUur ? 'nu' : `${uren[i].nr}e`, nuUur), uren[i].van, uren[i].tot);
        hoogtes.push('minmax(70px, auto)'); rij.set(i, hoogtes.length); tijd.style.gridColumn = 1; tijd.style.gridRow = hoogtes.length; vak.append(tijd);
        const p = i < groep.tot && pauzeNa(uren, i);
        if (p) {
          // Zelfde balk als de andere pauzes. Loopt een tegel door, dan stopt de balk ervoor.
          const bezig = vandaag && m >= p.van && m < p.tot, dicht = groep.leden.filter(l => l.s <= i && l.t > i).map(l => l.baan), eerste = dicht.length ? Math.min(...dicht) : groep.banen;
          const c = tijdvan(el('div', 'pauzebalk pauzecel' + (bezig ? ' nu' : ''), icoon('pauze'), el('b', '', p.naam), el('span', '', `${klok(p.van)}–${klok(p.tot)}`)), p.van, p.tot);
          hoogtes.push('auto'); c.style.gridColumn = `1 / ${eerste + 2}`; c.style.gridRow = hoogtes.length; vak.append(c);
        }
      }
      if (!u) {
        const van = Math.min(...groep.leden.map(l => l.b.van)), tijd = uurCel(klok(van), klok(Math.max(...groep.leden.map(l => l.b.tot))));
        hoogtes.push('auto'); tijd.style.gridColumn = 1; tijd.style.gridRow = 1; vak.append(tijd);
      }
      vak.style.gridTemplateRows = hoogtes.join(' ');
      vak.append(...zijCellen(groep, (c, l) => { c.style.gridColumn = l.baan + 2; c.style.gridRow = u ? `${rij.get(l.s)} / ${rij.get(l.t) + 1}` : 1; }, i => uren[i]?.nr));
      groeit(vak, groep.banen);
      if (u) vorige = groep.tot;
      rijen.push(vak);
      continue;
    }
    // Een blokuur of examen loopt door over de volgende lesuren, zoals op laptop.
    let tot = s;
    if (u && b.les) while (uren[tot + 1] && uren[tot + 1].van < b.tot - 5 && !x.blokken.some(o => o !== b && uurVan(uren, o.van) === tot + 1)) tot++;
    if (u) vorige = tot;
    const einde = u ? uren[tot].tot : b.tot, nu = u && vandaag && m >= b.van && m < Math.max(b.tot, einde);
    let links;
    if (!u) links = uurCel(klok(b.van), nu ? 'nu' : b.les ? klok(b.tot) : '', nu);
    else {
      const cellen = [];
      for (let i = s; i <= tot; i++) {
        const hier = vandaag && m >= uren[i].van && m < uren[i].tot;
        cellen.push(tijdvan(uurCel(klok(i === s ? b.van : uren[i].van), hier ? 'nu' : `${uren[i].nr}e`, hier), uren[i].van, uren[i].tot));
        const p = i < tot && pauzeNa(uren, i);
        if (p) cellen.push(tijdvan(el('div', 'moment tussen', icoon('pauze'), el('span', '', klok(p.van))), p.van, p.tot));
      }
      links = el('div', 'momenten', ...cellen);
    }
    rijen.push(el('div', 'dagrij' + (nu ? ' nu' : '') + (tot !== s ? ' lang' : ''), nu && m < einde && u && m >= u.van ? nuLijn({ van: u.van, tot: einde }) : null, links, tegel(b, { nr: u?.nr, chevron: true })));
  }
  const lijstje = el('div', 'daglijst' + (schuif ? (schuif > 0 ? ' van-rechts' : ' van-links') : ''),
    el('h3', 'dagtitel', volDatum(x.d) + (vandaag ? ' · vandaag' : '')),
    x.vrij ? el('div', 'losse', vrijePil(x.vrij)) : null,
    los.length ? el('div', 'losse', ...los.map(chip)) : null,
    el('div', 'dagkaart', ...rijen, !rijen.length ? leeg(x.vrij ? `${x.vrij.naam} · geen lessen` : 'Geen lessen op deze dag.') : null));
  schuif = 0;
  let begin = null;
  const inWeek = STIPSOORT.filter(t => dagen.some(d => d.stip.includes(t)));
  const legende = inWeek.length ? el('div', 'stiplegende', ...inWeek.map(t => el('span', '', el('i', 'dagstip st-' + t), STIPNAAM[t]))) : null;
  legende?.setAttribute('aria-hidden', 'true');
  const vlak = el('div', 'dagvlak', keuze, legende, lijstje);
  vlak.addEventListener('touchstart', e => begin = [e.touches[0].clientX, e.touches[0].clientY], { passive: true });
  vlak.addEventListener('touchend', e => {
    if (!begin) return;
    const dx = e.changedTouches[0].clientX - begin[0], dy = e.changedTouches[0].clientY - begin[1];
    begin = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) stap(dx < 0 ? 1 : -1);
  }, { passive: true });
  return vlak;
}
matchMedia('(max-width:820px)').addEventListener('change', () => { if (scherm === 'agenda' && gebruiker) teken(); });
// De rode nu-lijn schuift mee.
setInterval(() => { if (['agenda', 'vandaag', 'examens'].includes(scherm) && gebruiker && geladen && !document.hidden && !document.querySelector('dialog[open]') && !$('scherm').contains(document.activeElement)) tekenInhoud(); }, 60000);
// De to-dolijst: vijf weken vanaf de getoonde week. Laptop: naast het rooster. Gsm: achter een knop.
let toonAf = false, toonTodo = false;
const todoVakken = new Set(); // to-do filteren op één of meer vakken
function takenLijst(start) {
  const eind = new Date(start); eind.setDate(eind.getDate() + 35);
  const alle = zichtbareAgenda().filter(e => e.soort === 'taak' && new Date(e.van) >= start && new Date(e.van) < eind);
  const dagen = new Map();
  const vakken = [...new Set(alle.filter(t => toonAf || !t.klaar).map(t => t.vak).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  for (const v of [...todoVakken]) if (!vakken.includes(v)) todoVakken.delete(v);
  const chips = vakken.length < 2 ? null : el('div', 'vakfilter', ...vakken.map(v => { const k = knop('filterchip', () => { todoVakken.has(v) ? todoVakken.delete(v) : todoVakken.add(v); teken(); }, stip(v), v); k.setAttribute('aria-pressed', todoVakken.has(v)); return k; }), todoVakken.size ? knop('filterchip wis', () => { todoVakken.clear(); teken(); }, 'Wis filter') : null);
  for (const t of alle.filter(t => (toonAf || !t.klaar) && (!todoVakken.size || todoVakken.has(t.vak)))) dagen.set(+dag0(t.van), [...(dagen.get(+dag0(t.van)) || []), t]);
  const kortDatum = d => d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
  const af = alle.filter(t => t.klaar).length;
  return el('section', 'takenlijst',
    el('div', 'takenkop', el('div', '', el('h3', '', 'To-do'), el('small', 'mut', `${kortDatum(start)} – ${kortDatum(new Date(eind - 1))}`)),
      knop('knop stil klein', () => bewerk('agenda', null, { soort: 'taak' }), '+ Eigen to-do')),
    chips,
    ...(dagen.size ? [...dagen].flatMap(([d, taken]) => [el('h4', '', lang(d)), ...taken.map(t => taakRegel(t, true))]) : [leeg('Niets meer te doen in deze periode.')]),
    af ? knop('toonaf', () => { toonAf = !toonAf; teken(); }, toonAf ? 'Verberg afgewerkte' : `Toon afgewerkte (${af})`) : null);
}
// Gsm: kiezen tussen de dag en de to-dolijst.
function gsmAgenda() {
  const open = takenOpen().filter(t => !t.klaar).length;
  const tab = (naam, todo) => { const k = knop('', () => { toonTodo = todo; teken(); }, naam); k.setAttribute('aria-pressed', toonTodo === todo); return k; };
  const inhoud = toonTodo ? takenLijst(weekStart()) : dagBeeld();
  return el('div', '', el('div', 'seg tabs', tab('Rooster', false), tab(open ? `To-do (${open})` : 'To-do', true)), inhoud);
}
const maandagVan = d => { const x = dag0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const weekStart = () => { const x = maandagVan(new Date()); x.setDate(x.getDate() + week * 7); return x; };
// Onder de titel: welke week. Het onzichtbare datumveld ligt erover: een tik opent de kiezer van je toestel.
function weekKiezer() {
  const start = weekStart();
  const veld = el('input', 'weekdatum'); veld.type = 'date'; veld.ariaLabel = 'Ga naar datum';
  veld.value = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  veld.onchange = () => { if (!veld.value) return; dagNr = Math.min(4, (new Date(veld.value + 'T12:00').getDay() + 6) % 7); week = Math.round((maandagVan(veld.value + 'T12:00') - maandagVan(new Date())) / 6048e5); teken(); };
  return el('span', 'kiezer', el('small', 'weektitel', 'Week van ' + start.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' }) + ' ▾'), veld);
}
function plannerKop() {
  const pijl = (t, stap, naam) => { const k = knop('', () => { week += stap; teken(); }, t); k.setAttribute('aria-label', naam); return k; };
  return [el('div', 'pijlen', pijl('‹', -1, 'Vorige week'), knop('nuknop', () => { week = 0; dagNr = null; teken(); }, 'Vandaag'), pijl('›', 1, 'Volgende week')), plusKnop()];
}

const SCHERMEN = {
  vandaag: { titel: 'Vandaag', teken() {
    const taken = takenOpen().filter(e => !e.klaar);
    const gewoon = { examens: examenKaart, vakantie: () => onderdeel('agenda', vakantieKaart), les: () => onderdeel('agenda', volgendeLesKaart), boekentas: () => aan('agenda') && aan('boekentas') ? boekentasKaart() : null, aftellen: () => onderdeel('aftellen', aftelKaart), streak: () => !BEKIJK && aan('focus') ? onderdeel('streak', streakKaart) : null };
    // Wat al bij de examens staat, niet nog eens bij binnenkort.
    const p = examenNu(), alBij = new Set(p ? examenLijst(p).flatMap(e => e.leden) : []), rest = taken.filter(e => !alBij.has(e.id));
    if (isHoger()) {
      const herkansen = hVakken().filter(v => hogerVak(v).status === 'tweedezit');
      return vandaagBlokken({ ...gewoon,
        alarm: () => waarschuwing(aan('punten') ? hAlarmen(hVakken()) : []), kpis: () => aan('punten') ? hKpis() : null,
        binnenkort: () => aan('agenda') && kaart('Deadlines en examens', ...(rest.length ? rest.slice(0, 6).map(taakKaart) : [leeg('Niets op de planning.', knop('knop stil', () => bewerk('agenda', null, { soort: 'taak' }), '+ Taak'))]), knop('knop stil', () => bewerk('agenda', null, { soort: 'taak' }), '+ Deadline')),
        punten: () => aan('punten') && kaart('2e zit', hLijst(herkansen, 'Geen vakken in 2e zit.'), mijnVakken().length ? null : knop('knop', nieuwVak, '+ Voeg je eerste vak toe')) });
    }
    const c = cijfers(), nieuwZichtbaar = aan('punten') && nieuwePunten().length && !(inst.vandaag?.uit || []).includes('nieuwepunten'), laatste = opDatum(c.punten).filter(p => !nieuwZichtbaar || !isNieuw(p)).slice(0, 5);
    return vandaagBlokken({ ...gewoon,
      alarm: () => waarschuwing(aan('punten') ? vakAlarmen(c) : []),
      nieuwepunten: () => aan('punten') ? recenteKaart('Nieuwe punten') : null,
      kpis: () => aan('punten') ? kpis(c, ['Te doen', String(taken.length), taken.length === 1 ? 'taak of toets' : 'taken en toetsen']) : null,
      binnenkort: () => onderdeel('agenda', () => kaart('Binnenkort', ...(rest.length ? rest.slice(0, 5).map(taakKaart) : [leeg('Niets op de planning.', knop('knop stil', () => bewerk('agenda', null, { soort: 'taak' }), '+ Taak'))]))),
      punten: () => onderdeel('punten', () => kaart('Laatste punten', ...(laatste.length ? laatste.map(p => toetsRegel(p, true)) : [leeg('Hier komen je laatste punten. Koppel de extensie onder Profiel, of vul er zelf een in.', knop('knop stil', () => bewerk('punt'), '+ Punt'))]))) });
  } },
  examens: { titel: 'Examens', teken: () => examenScherm() },
  punten: { titel: 'Punten', acties() {
    if (isHoger()) {
      const h = el('select'); h.ariaLabel = 'Periode';
      h.append(new Option('Heel jaar', ''), new Option('Semester 1', '1'), new Option('Semester 2', '2'));
      h.value = periode; h.onchange = () => { periode = h.value; teken(); };
      return [segKeuze(h), knop('knop naarplus', nieuwVak, '+ Vak')];
    }
    const s = el('select'); s.ariaLabel = 'Periode';
    s.append(new Option('Heel jaar', ''), ...[...new Set([...lijst('punt').map(semesterVan), Number(huidigSemester())])].sort().map(n => new Option('Semester ' + n, String(n))));
    s.value = periode; s.onchange = () => { periode = s.value; teken(); };
    return [segKeuze(s), lijst('rapport').length ? el('div', 'seg rechts', ...['tabel', 'rapport'].map(w => { const k = knop('', () => { weergave = w; teken(); }, w === 'tabel' ? 'Resultaten' : 'Rapport'); k.setAttribute('aria-pressed', weergave === w); return k; })) : null, knop('knop', () => bewerk('punt', null, { vak: gekozenVak, datum: new Date().toISOString().slice(0, 10) }), '+ Punt')].map((k, i) => { if (i === 2) k.classList.add('naarplus'); return k; });
  }, teken() {
    if (isHoger()) return hogerPunten();
    if (weergave === 'rapport' && lijst('rapport').length) return rapportScherm();
    const c = cijfers();
    if (!c.vakken.some(v => v.naam === gekozenVak)) gekozenVak = c.vakken[0]?.naam || '';
    const kies = v => () => { gekozenVak = v.naam; teken(); if (smal()) naarDeel('.vakpaneel'); };
    const overzicht = true
      ? el('div', 'kaart lijst vakkenlijst', ...c.vakken.map(v => { const al = alarmVak(v), b = el('span', 'balk', el('i')); b.style.setProperty('--w', Math.max(0, Math.min(100, v.totaal || 0)) + '%'); b.style.setProperty('--vk', kleurVan(v.naam));
          return knop('tr vakrij' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('b', 'naam', stip(v.naam), v.naam), el('b', 'pct w-' + (al || 'goed'), pct(v.totaal), al ? el('span', 'sr', ' ' + ALARM[al]) : null), b,
            el('span', 'meta mut', (n => n ? el('span', 'label nieuwlabel', n + ' nieuw') : null)(v.eigen.filter(isNieuw).length), [v.punt !== '–' && v.punt, v.dw !== null && 'DW ' + pct(v.dw), v.pw !== null && 'PW ' + pct(v.pw)].filter(Boolean).join(' · ')), miniLijn(vakVerloop(v), v.naam)); }))
      : el('div', 'tegels', ...c.vakken.map(v => { const vul = el('div', 'vul'); vul.style.width = (v.totaal || 0) + '%'; vul.style.background = kleurVan(v.naam);
          return knop('kaart tegel' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('div', 'rij', el('b', 'naam', v.naam), miniLijn(vakVerloop(v), v.naam)), el('div', 'groot w-' + (alarmVak(v) || 'goed'), pct(v.totaal)), el('div', 'spoor', vul), el('div', 'mut', [v.punt, alarmVak(v) && ALARM[alarmVak(v)].toLowerCase()].filter(Boolean).join(' · '))); }));
    const v = c.vakken.find(x => x.naam === gekozenVak);
    if (!v) return [leeg('Nog geen punten.', knop('knop', () => bewerk('punt'), '+ Punt'))];
    const paneel = kaart(`${v.naam} · ${pct(v.totaal)}`,
      el('div', 'vakacties', alarmVak(v) ? el('span', 'label al-' + alarmVak(v), ALARM[alarmVak(v)]) : null, doelKnop(doelVak(v.naam), '%', () => doelVenster('Doel voor ' + v.naam, doelVak(v.naam), 100, zetDoelVak(v.naam))), aan('halen') ? knop('doelknop', () => nodigVenster(v), 'Wat moet ik halen?') : stand('halen') === 'grijs' ? Object.assign(knop('doelknop', null, 'Wat moet ik halen: binnenkort'), { disabled: true }) : null),
      ...opDatum(v.eigen).map(p => toetsRegel(p, false)));
    paneel.classList.add('vakpaneel');
    return [waarschuwing(vakAlarmen(c)), puntHero(c, ['Toetsen', String(c.punten.length), c.vakken.length === 1 ? '1 vak' : `${c.vakken.length} vakken`]), recenteKaart(), el('div', 'kolommen', el('div', '', overzicht), el('div', '', paneel)), totaalKaart(c)];
  } },
  agenda: { titel: 'Agenda', acties: () => plannerKop(), teken() {
    const start = weekStart();
    if (smal()) return [examenNotitie(start), gsmAgenda()];
    const vlak = rooster(start); vlak.classList.add('met-todo'); vlak.append(takenLijst(start));
    return [examenNotitie(start), vlak];
  } },
  focus: { titel: 'Focus', teken: () => focusScherm() },
  groepen: { titel: 'Groepen', teken: () => groepenScherm() },
  berichten: { titel: 'Berichten', acties: () => [zoekveld('Zoek in berichten'), ...(BEKIJK ? [] : [knop('knop', () => bewerk('bericht', null, { van: 'Ik', datum: new Date().toISOString() }), '+ Eigen bericht')])], teken() {
    const q = zoek.toLowerCase();
    const l = lijst('bericht').filter(b => !q || `${b.van} ${b.onderwerp} ${b.tekst}`.toLowerCase().includes(q)).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    if (!l.some(b => b.id === gekozenBericht)) gekozenBericht = l[0]?.id || '';
    const b = l.find(x => x.id === gekozenBericht);
    return [el('div', 'twee' + (detail && b ? ' open' : ''), el('div', 'kaart lijst', ...(l.length ? l.map(x => { const rond = el('span', 'rond', (x.van || '?').trim()[0]?.toUpperCase() || '?'); rond.style.background = kleurVan(x.van);
      return knop('item' + (x.id === gekozenBericht ? ' gekozen' : '') + (x.ongelezen ? ' nieuw' : ''), () => { gekozenBericht = x.id; toonDetail(); }, rond, el('span', 'groei', el(x.ongelezen ? 'b' : 'span', 'knip', x.van || ''), el('span', 'knip mut', x.onderwerp || '(geen onderwerp)')), el('small', 'mut', kort(x.datum))); }) : [leeg('Geen berichten. Wat je school via Smartschool stuurt, komt hier vanzelf bij.')])),
      el('article', 'kaart', terugKnop('Berichten'), ...(b ? [el('div', 'rij', el('h3', 'naam', b.onderwerp || '(geen onderwerp)'), pen('bericht', b)), el('p', 'mut', `${b.van || ''} · ${kort(b.datum)}`), el('div', 'tekst', b.tekst || (b.ongelezen ? 'Nog ongelezen in Smartschool. Gradus opent het niet, zodat het ongelezen blijft.' : 'Geen tekst opgehaald.')), ligtVast(b) ? el('div', 'knoppen', meldKnop('bericht', b)) : null] : [leeg('Kies een bericht.')])))];
  } },
  bestanden: { titel: 'Vakken en bestanden', acties: () => [zoekveld('Zoek een bestand'), knop('knop stil', () => isHoger() ? nieuwVak() : bewerk('vak', null), '+ Vak'), knop('knop', () => mijnVakken().length ? bewerk('bestand', null, { vak: gekozenMap, pad }) : toast('Maak eerst een vak aan.'), '+ Link')], teken() {
    const vakken = mijnVakken().sort((a, b) => a.naam.localeCompare(b.naam, 'nl')), bestanden = lijst('bestand').filter(f => !isHoger() || vakken.some(v => v.id === f.vak)).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
    if (!vakken.some(v => v.id === gekozenMap)) { gekozenMap = vakken[0]?.id || ''; pad = []; }
    const v = vakken.find(x => x.id === gekozenMap);
    const rij = (f, waar) => { const s = (/\.([a-z0-9]{2,4})$/i.exec(f.naam)?.[1] || (/pdf/i.test(f.soort) ? 'pdf' : /word/i.test(f.soort) ? 'doc' : /powerpoint/i.test(f.soort) ? 'ppt' : /excel/i.test(f.soort) ? 'xls' : 'link')).slice(0, 4).toLowerCase();
      return el('div', 'item', el('span', 'type t-' + s.slice(0, 3), s.toUpperCase()), el('span', 'groei', buiten(f.naam, f.url, 'naam'), el('small', 'mut', [waar, f.datum?.slice?.(0, 10)].filter(Boolean).join(' · '))), veilig(f.download) && buiten('↓', f.download, 'knop stil klein'), pen('bestand', f)); };
    let inhoud;
    const q = zoek.toLowerCase();
    if (q) inhoud = bestanden.filter(f => f.naam.toLowerCase().includes(q)).slice(0, 200).map(f => rij(f, [vakken.find(x => x.id === f.vak)?.naam, ...(f.pad || [])].filter(Boolean).join(' / ')));
    else if (v) {
      const eigen = bestanden.filter(f => f.vak === v.id);
      const paden = [...(v.mappen || []), ...eigen.map(f => f.pad || [])].flatMap(p => p.map((_, i) => p.slice(0, i + 1)));
      const sub = [...new Map(paden.filter(p => p.length === pad.length + 1 && pad.every((x, i) => p[i] === x)).map(p => [p.join('\n'), p])).values()];
      inhoud = [el('div', 'kruimels', ...[v.naam, ...pad].map((n, i) => knop('', () => { pad = pad.slice(0, i); teken(); }, (i ? '› ' : '') + n)), pen(v.hoger ? 'hvak' : 'vak', v)),
        ...sub.map(p => knop('item', () => { pad = p; teken(); }, el('span', 'type t-map', '▸'), el('b', 'groei naam', p.at(-1)))),
        ...eigen.filter(f => gelijk(f.pad || [], pad)).map(f => rij(f))];
      if (inhoud.length === 1) inhoud.push(leeg('Deze map is nog leeg. Voeg bovenaan een link of bestand toe.'));
      if (!pad.length) inhoud.push(notitieBlok(v));
      if (veilig(v.url) || ligtVast(v)) inhoud.push(el('div', 'knoppen', veilig(v.url) && buiten('Vak openen in Smartschool', v.url, 'knop stil'), ligtVast(v) && meldKnop('vak', v)));
    } else inhoud = [leeg('Hier komen je vakken, met hun bestanden, links en notities.', knop('knop', () => bewerk('vak'), '+ Vak'))];
    return [el('div', 'twee' + (detail || q ? ' open' : ''), el('div', 'kaart lijst', ...vakken.map(x => knop('item' + (x.id === gekozenMap ? ' gekozen' : ''), () => { gekozenMap = x.id; pad = []; zoek = ''; toonDetail(); }, stip(x.naam), el('span', 'groei', el('b', 'naam', x.naam), el('small', 'mut', x.leerkracht || '')), el('small', 'mut', bestanden.filter(f => f.vak === x.id).length)))), el('div', 'kaart', q ? null : terugKnop('Vakken'), ...inhoud))];
  } },
  profiel: { titel: 'Profiel', teken: () => profiel() }
};
function toonDetail() { if (smal()) lijstStand = schuiver().scrollTop; detail = true; teken(); if (smal()) naarHoogte(0); }
const terugKnop = naam => knop('terug', () => { detail = false; teken(); naarHoogte(lijstStand); }, '‹ ' + naam);
function zoekveld(t) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: t, value: zoek, id: 'zoek', ariaLabel: t }); i.oninput = () => { zoek = i.value; tekenInhoud(); }; return i; }

// ---------- venster met voortgang ----------
let ophaalStart = 0, ophaalWacht;
function vensterOphalen(pct, titel, uitleg, ...knoppen) {
  const d = $('venster');
  delete d.dataset.uitleg;
  // Zelfde scherm, alleen cijfers veranderd: pas ter plekke aan, zodat de knop niet onder je vinger verdwijnt.
  const oud = d.dataset.ophalen && d.open && !knoppen.length && d.querySelectorAll('.knoppen .knop').length === 1 && d.querySelector('.procent');
  if (oud && pct < 100) {
    d.querySelector('h3').textContent = titel; d.querySelector('.procent').textContent = pct + '%';
    d.querySelector('.vul').style.width = pct + '%'; d.querySelector('[role=progressbar]').setAttribute('aria-valuenow', pct);
    d.querySelector('p.mut').textContent = uitleg; return;
  }
  d.dataset.ophalen = '1';
  const vul = el('div', 'vul'); vul.style.width = pct + '%';
  const balk = el('div', 'spoor groot-spoor', vul);
  balk.setAttribute('role', 'progressbar'); balk.setAttribute('aria-valuenow', pct);
  d.replaceChildren(el('div', 'wachtvlek'), el('h3', '', titel), el('div', 'procent', pct + '%'), balk, el('p', 'mut', uitleg),
    el('div', 'knoppen', ...knoppen, knop('knop stil', () => d.close(), knoppen.length || pct === 100 ? 'Sluiten' : 'Op de achtergrond verder')));
  if (!d.open) toonDialoog(d);
}
$('venster').addEventListener('close', () => {
  const d = $('venster');
  if (d.dataset.ophalen) { d.classList.add('meteen'); setTimeout(() => d.classList.remove('meteen'), 60); } // het wachtscherm gaat in één keer weg
  delete d.dataset.ophalen;
});
function begin() {
  ophaalStart = Date.now();
  clearTimeout(ophaalWacht);
  vensterOphalen(0, 'Verbinden met de extensie…', 'Even geduld.');
  ophaalWacht = setTimeout(() => {
    if ($('venster').open && $('venster').dataset.ophalen) vensterOphalen(0, 'Geen reactie van de extensie', 'Herlaad de extensie in chrome://extensions en herlaad daarna deze pagina.', knop('knop', () => location.reload(), 'Pagina herladen'));
  }, 10000);
}
function haalNu() { begin(); window.postMessage({ gradus: 'haal' }, location.origin); }
function volgOphalen(v) {
  const d = $('venster');
  if (!d.open || !d.dataset.ophalen || v.tijd < ophaalStart - 1000) return;
  clearTimeout(ophaalWacht);
  if (v.bezig) vensterOphalen(v.pct || 1, v.stap || 'Ophalen…', 'Laat Chrome open. Je mag dit venster sluiten.');
  else if (v.fouten?.length) vensterOphalen(v.pct === 100 ? 100 : 0, 'Niet alles gelukt', v.fouten.join(' · '), knop('knop', haalNu, 'Opnieuw proberen'));
  else vensterOphalen(100, 'Alles opgehaald', 'Je gegevens staan in Gradus.', knop('knop', () => { $('venster').close(); reveal(); }, 'Bekijk je overzicht'));
}

// ---------- profiel en koppelen ----------
let extensie = false, gebruiker = null, beheerder = false;
async function koppel() {
  const sleutel = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sleutel)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const { error } = await db.from('koppelingen').upsert({ user_id: gebruiker.id, hash });
  if (error) return meldFout('Koppelen mislukt: ' + error.message);
  begin();
  window.postMessage({ gradus: 'koppel', sleutel }, location.origin);
}
// Zwevende avatar op het profiel; tik om een profielfoto te kiezen (verkleind opgeslagen in je instellingen).
function profAvatar(voornaam) {
  const b = el('button', 'profavatar' + (inst.foto ? ' metfoto' : ''), inst.foto ? null : voornaam[0].toUpperCase());
  b.type = 'button'; b.title = 'Profielfoto kiezen'; b.setAttribute('aria-label', 'Profielfoto kiezen');
  if (inst.foto) { const i = el('img'); i.src = inst.foto; i.alt = ''; b.append(i); }
  // Vloeiend zweven: een paar sinussen met verschillende snelheid, dus nooit dezelfde baan en geen haperingen.
  let pauze = false, t0 = performance.now(), vorige = 0;
  b.addEventListener('pointerdown', () => pauze = true); ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => b.addEventListener(e, () => pauze = false));
  const zweef = t => { if (!b.isConnected) return; if (!pauze) vorige = (t - t0) / 1000;
    const x = Math.sin(vorige * .55) * 95 + Math.sin(vorige * .23 + 1) * 25, y = Math.sin(vorige * .8 + 1.3) * 7 + Math.sin(vorige * .37) * 3, r = Math.sin(vorige * .55 + .6) * 7;
    b.style.transform = `translate(${x}%,${y}%) rotate(${r}deg)`; requestAnimationFrame(zweef); };
  requestAnimationFrame(zweef);
  if (BEKIJK) return b;
  const f = el('input'); f.type = 'file'; f.accept = 'image/*'; f.hidden = true;
  f.onchange = () => { const bestand = f.files[0]; if (!bestand) return; doe(async () => {
    const url = URL.createObjectURL(bestand), img = new Image();
    await new Promise((ok, fout) => { img.onload = ok; img.onerror = () => fout(new Error('Die foto kan niet gelezen worden.')); img.src = url; });
    const z = 192, c = document.createElement('canvas'); c.width = c.height = z;
    const s = Math.min(img.width, img.height), cx = c.getContext('2d');
    cx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, z, z); URL.revokeObjectURL(url);
    await bewaarInst({ foto: c.toDataURL('image/jpeg', .85) }); teken(); toast('Profielfoto bewaard.'); }); };
  b.onclick = () => f.click(); b.append(f);
  return b;
}
// Begin van semester 1 en 2: jezelf > school > niveau > iedereen (beheerder). Leeg = standaard.
function semesterVelden(w) {
  const vandaag = new Date().toLocaleDateString('sv-SE'), basis = semesterRegel(vandaag, false, w || inst);
  const eigen = w ? { s1: w.sem1, s2: w.sem2 } : { s1: inst.sem1 || '', s2: inst.sem2 || '' };
  const lees = () => ({ s1: i1.value, s2: i2.value });
  const maak = (naam, waarde, plaats) => { const i = el('input'); Object.assign(i, { type: 'date', value: waarde || plaats || '' }); return [i, el('label', '', naam, i)]; };
  const [i1, l1] = maak('Begin semester 1', eigen.s1, basis?.start1), [i2, l2] = maak('Begin semester 2', eigen.s2, basis?.start2);
  const bewaar = () => {
    const { s1, s2 } = lees();
    if (w) { w.sem1 = s1; w.sem2 = s2; return; }
    if ((s1 && s2 && s2 <= s1)) return toast('Semester 2 moet na semester 1 beginnen.');
    if (!s1 !== !s2) return; // pas bewaren als beide ingevuld zijn
    const zelfde = basis && s1 === basis.start1 && s2 === basis.start2;
    doe(async () => { await bewaarInst({ sem1: zelfde ? '' : s1, sem2: zelfde ? '' : s2 }); periode = huidigSemester(); });
  };
  i1.onchange = i2.onchange = bewaar;
  const uitleg = el('p', 'mut', basis ? `Ingesteld door ${basis.bron === 'school' ? 'je school' : 'Gradus'}. Pas aan als het bij jou anders is.` : 'Zonder datums loopt semester 2 van februari tot en met augustus.');
  return [uitleg, el('div', 'tweekol', l1, l2), (inst.sem1 || inst.sem2) && !w ? knop('knop stil', () => doe(async () => { await bewaarInst({ sem1: '', sem2: '' }); periode = huidigSemester(); }), 'Terug naar standaard') : null];
}
function semWaarden(w) {
  const basis = semesterRegel(new Date().toLocaleDateString('sv-SE'), false, w);
  const ok_ = w.sem1 && w.sem2 && w.sem2 > w.sem1 && !(basis && w.sem1 === basis.start1 && w.sem2 === basis.start2);
  return { sem1: ok_ ? w.sem1 : '', sem2: ok_ ? w.sem2 : '' };
}
var profielPagina = null; // welke pagina van Profiel open staat (null = het menu)
function profiel() {
  const keuze = (opties, nu, zet, naam) => { const s = el('select'); for (const [w, t] of opties) s.append(new Option(t, w)); s.value = nu; s.onchange = () => doe(() => zet(s.value)); return keuzeVeld(naam, s); };
  const bereik = el('input'); Object.assign(bereik, { type: 'range', min: 0, max: 100, step: 5, value: inst.aandeel, ariaLabel: 'Aandeel dagelijks werk' });
  const verdeling = () => `Dagelijks werk ${bereik.value}% · proefwerken ${100 - bereik.value}%`;
  const verdelingTekst = el('b', '', verdeling());
  bereik.oninput = () => verdelingTekst.textContent = verdeling();
  bereik.onchange = () => doe(() => bewaarInst({ aandeel: Number(bereik.value) }));
  const ander = el('details', '', el('summary', '', 'Verdeling aanpassen'), verdelingTekst, bereik);
  const weg = rijen.filter(r => r.verwijderd && !r.bron);
  const hoger = isHoger();
  const voornaam = (inst.naam || gebruiker?.user_metadata?.naam || gebruiker?.email?.split('@')[0] || '').trim().split(/\s+/)[0];
  const tegel = (naam, status, kleur, icoon, actie) => { const b = el('button', 'apptegel', el('span', 'appicoon', icoon), el('b', '', naam), el('small', '', status)); b.type = 'button'; b.style.setProperty('--ac', kleur); b.onclick = actie; return b; };
  // De extensie haalt om de 10 minuten op zolang Chrome openstaat; recent opgehaald = actief.
  const extActief = !!gekoppeld && !!laatstOpgehaald && Date.now() - Date.parse(laatstOpgehaald) < 25 * 60e3;
  const pushNu = typeof Notification !== 'undefined' && Notification.permission === 'granted' && typeof pushAan !== 'undefined' && pushAan;
  const appsRij = el('section', 'kaart', el('h3', '', 'Gekoppeld'), el('div', 'appsrij',
    tegel('Smartschool', hoger ? 'Niet nodig' : gekoppeld ? 'Gekoppeld' : 'Niet gekoppeld', '#2f7bf0', 'S', () => {
      if (hoger) return toast('Voor hoger onderwijs heb je Smartschool niet nodig.');
      if (!extensie) return toast('Open Gradus op je laptop in Chrome, met de extensie aan.');
      gekoppeld ? haalNu() : koppel(); }),
    tegel('Extensie', extActief ? 'Haalt vanzelf op' : gekoppeld ? 'Niet actief' : extensie ? 'Niet gekoppeld' : 'Niet gevonden', '#e0662a', ikoon(LIJN.extensie), () => {
      const laatst = laatstOpgehaald ? 'Laatst opgehaald: ' + wanneer(laatstOpgehaald) + '.' : 'Nog niets opgehaald.';
      if (extensie) { toast(extActief ? 'Actief. ' + laatst : laatst, haalNu, 'Nu ophalen'); return; }
      if (gekoppeld) { toast((extActief ? 'Actief, haalt om de 10 minuten op. ' : 'Niet actief: Chrome staat dicht of de extensie is uit. ') + laatst); return; }
      toonUitleg(); }),
    tegel('Meldingen', pushNu ? 'Aan' : 'Uit', '#7a4fd0', ikoon(LIJN.meldingen), () => {
      if (typeof Notification === 'undefined') return toast('Dit toestel ondersteunt geen meldingen.');
      doe(async () => { if (pushNu) { await zetPushUit(); toast('Meldingen staan uit.'); } else await zetPushAan(); }); }),
    tegel('Account', gebruiker?.email ? 'Aangemeld' : '–', '#2e9c62', ikoon(LIJN.account), () => { profielPagina = 'account'; teken(); naarHoogte(0); })));
  const PAGINAS = {
    gegevens: { titel: 'Mijn gegevens', icoon: '👤', kleur: '#2f7bf0', waarde: [inst.klas, inst.jaar].filter(Boolean).join(' · '), kaarten: () => [
    kaart('Mijn gegevens',
      el('p', '', el('b', '', inst.naam || 'Nog geen naam'), el('br'), [NIVEAUS[inst.niveau || 'secundair'][0], schoolVan(inst.school)?.naam, inst.klas, inst.jaar].filter(Boolean).join(' · ')),
      el('div', 'knoppen', knop('knop stil', () => instellen(), 'Aanpassen')))] },
    semesters: { titel: 'Semesters', icoon: '🗓', kleur: '#e0662a', kaarten: () => [kaart('Semesters', ...semesterVelden())] },
    berekening: { titel: hoger ? 'Gemiddelde berekenen' : 'Totaal berekenen', icoon: '🧮', kleur: '#7a4fd0', kaarten: () => [
    hoger ? kaart('Zo wordt je gemiddelde berekend', ...hogerUitleg()) : kaart('Zo wordt je totaal berekend',
      el('p', '', el('b', '', 'Per vak: '), `dagelijks werk ${inst.aandeel}% + proefwerken ${100 - inst.aandeel}%.`, ' Nog geen proefwerk, dan telt enkel dagelijks werk.'),
      schoolVan(inst.school)?.dw >= 0 && schoolVan(inst.school)?.dw !== null ? el('p', 'mut', normaal(schoolVan(inst.school))) : null,
      el('p', '', el('b', '', 'Totaal: '), 'het gemiddelde van al je vakken. Elk vak telt even zwaar.'),
      el('p', '', el('b', '', 'Heel het jaar: '), 'het gemiddelde van semester 1 en 2.'),
      ander)] },
    vandaag: { titel: 'Vandaag-scherm', icoon: '☀️', kleur: '#d99a1a', kaarten: () => [vandaagInstelKaart()] },
    boekentas: { titel: 'Boekentas', icoon: '🎒', kleur: '#2e9c62', kaarten: () => [tasInstelKaart()] },
    examens: { titel: 'Examenmodus', icoon: '📝', kleur: '#c2414b', kaarten: () => [examenInstelKaart()] },
    meldingen: { titel: 'Meldingen', icoon: '🔔', kleur: '#7a4fd0', kaarten: () => [meldInstelKaart(), (!hoger || meldingen.length) ? meldKaart() : null] },
    extensie: { titel: 'Smartschool-extensie', icoon: '⌘', kleur: '#e0662a', kaarten: () => [
    kaart('Smartschool-extensie', el('p', '', extensie ? 'Extensie gevonden in deze browser.' : aanraak() ? 'De extensie werkt op je laptop in Chrome. Wat ze daar ophaalt, verschijnt hier vanzelf.' : 'Niet gevonden. Installeer of herlaad de extensie in Chrome op je laptop en herlaad deze pagina.'),
      gekoppeld && el('p', 'opgehaald', el('b', '', 'Laatst opgehaald: '), laatstOpgehaald ? wanneer(laatstOpgehaald) : 'nog niet'),
      el('div', 'knoppen', knop('knop stil', reveal, 'Je overzicht'), extensie && knop('knop', koppel, 'Koppel extensie'), extensie && knop('knop stil', haalNu, 'Nu ophalen'), knop('knop stil', () => toonUitleg(), 'Uitleg')))] },
    account: { titel: 'Account', icoon: '@', kleur: '#2e9c62', kaarten: () => [
      kaart('Account', el('p', '', gebruiker?.email || ''), keuze([['', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']], inst.thema, v => bewaarInst({ thema: v }), 'Thema'),
        keuze([['', 'Volledig'], ['rustig', 'Rustig']], inst.beweging || '', v => bewaarInst({ beweging: v }), 'Beweging'),
        el('div', 'accountknoppen', beheerder ? Object.assign(el('a', 'knop breedknop', 'Open je beheerapp'), { href: 'beheer/' }) : null, beheerder ? Object.assign(el('a', 'knop stil breedknop', 'Nieuwe versie proberen'), { href: 'nieuw/' }) : null, knop('knop stil', () => $('vernieuw').onclick(), 'App vernieuwen'), knop('knop stil', exporteer, 'Exporteer gegevens'), knop('knop stil', () => db.auth.signOut({ scope: 'local' }), 'Afmelden'), knop('knop stil rood', async () => {
          if (!await bevestig('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.', 'Verwijderen', true)) return;
          const { error } = await db.rpc('gradus_verwijder_account');
          if (error) return meldFout(error.message);
          await db.auth.signOut({ scope: 'local' });
        }, 'Verwijder account')), el('p', 'mut', 'Versie ' + VERSIE + ' · ', privacyLink()))] },
    wachtwoord: { titel: 'Wachtwoord', icoon: '🔑', kleur: '#6b7280', waarde: heeftWachtwoord() ? 'Ingesteld' : 'Niet ingesteld', kaarten: () => [wachtwoordKaart()] },
    verwijderd: { titel: 'Verwijderde items', icoon: '🗑', kleur: '#6b7280', waarde: weg.length ? String(weg.length) : '', kaarten: () => [
kaart('Verwijderde items', ...(weg.length ? weg.slice(0, 50).map(r => { const w = waarde(r); return el('div', 'toets rij', el('span', 'naam', w.titel || w.onderwerp || w.naam || w.vak || 'Item'), knop('knop stil klein', () => doe(() => herstel(r)), 'Zet terug')); }) : [leeg('Niets verwijderd. Wat je weggooit, kan je hier terugzetten.')]))] }
  };
  if (profielPagina && PAGINAS[profielPagina]) return [el('div', 'profielpagina', knop('terug', () => { const k = profielPagina; profielPagina = null; teken(); $('scherm').querySelector(`.menurij[data-pagina=${k}]`)?.animate([{ background: 'var(--zacht)' }, { background: 'transparent' }], { duration: 500, easing: 'ease-out' }); }, '‹ Profiel'), ...PAGINAS[profielPagina].kaarten().filter(Boolean))];
  const GROEPEN = [['Jij', ['gegevens', 'semesters', 'berekening']], ['Gradus', ['vandaag', 'boekentas', 'examens', 'meldingen', !hoger && 'extensie']], ['Account', ['account', 'wachtwoord', 'verwijderd']]];
  const menu = GROEPEN.map(([naam, sleutels]) => {
    const rijen = sleutels.filter(k => k && PAGINAS[k].kaarten().some(Boolean)).map(k => {
      const p = PAGINAS[k], ic = el('span', 'menuicoon', ikoon(LIJN[k]));
      const rij = knop('menurij', () => { profielPagina = k; teken(); naarHoogte(0); groeiUit($('scherm').querySelector('.profielpagina')); }, ic, el('span', 'menutitel', p.titel), p.waarde ? el('small', 'menuwaarde', p.waarde) : null, el('span', 'menupijl', '›'));
      rij.dataset.pagina = k; return rij;
    });
    return rijen.length ? el('section', 'menugroep', el('h4', '', naam), el('div', 'menulijst', ...rijen)) : null;
  });
  return [voornaam && el('div', 'profnaam', profAvatar(voornaam), el('b', '', voornaam)), appsRij,
    !hoger && gekoppeld === false && el('div', 'melding', el('div', '', 'Koppel de extensie om je gegevens uit Smartschool op te halen.'),
      extensie ? knop('knop stil', koppel, 'Koppel extensie') : el('small', '', 'Doe dit op je laptop in Chrome, met de Gradus-extensie aan.')),
    ...menu, el('section', 'menugroep', el('div', 'menulijst', knop('menurij rood', async () => { if (await bevestig('Afmelden op dit toestel?', 'Afmelden')) db.auth.signOut({ scope: 'local' }); }, el('span', 'menuicoon', ikoon(LIJN.afmelden)), el('span', 'menutitel', 'Afmelden'))))];
}
// Supabase zegt niet of een account een wachtwoord heeft, dus houden we dat zelf bij.
const heeftWachtwoord = () => !!gebruiker?.user_metadata?.wachtwoord;
function wachtwoordKaart() {
  const klaar = heeftWachtwoord(), form = wachtwoordFormulier();
  const k = kaart('Wachtwoord voor je gsm');
  k.id = 'wachtwoordkaart';
  k.querySelector('h2, h3')?.append(' ', el('span', 'label ' + (klaar ? 'gedaan' : 'dringend'), klaar ? '✓ Ingesteld' : 'Niet ingesteld'));
  if (klaar) {
    form.hidden = true;
    k.append(el('p', '', 'Je kan aanmelden met je wachtwoord of met een code per e-mail.'), knop('knop stil', e => { form.hidden = false; e.currentTarget.remove(); }, 'Wijzig wachtwoord'), form);
  } else k.append(el('p', '', 'Stel een wachtwoord in om je met e-mail en wachtwoord aan te melden.'), form);
  return k;
}
function naarWachtwoord() {
  scherm = 'profiel'; profielPagina = 'wachtwoord'; teken();
  const k = $('wachtwoordkaart');
  k.scrollIntoView({ behavior: 'smooth', block: 'center' });
  k.querySelector('input[name=nieuw]').focus({ preventScroll: true });
}
function wachtwoordFormulier() {
  const veld = (naam, tekst) => { const i = el('input'); Object.assign(i, { type: 'password', name: naam, autocomplete: 'new-password', minLength: 8, required: true, ariaLabel: tekst }); return i; };
  const een = veld('nieuw', 'Nieuw wachtwoord'), twee = veld('herhaal', 'Herhaal het wachtwoord'), status = el('p', 'mut');
  const mail = el('input'); Object.assign(mail, { type: 'email', autocomplete: 'username', value: gebruiker?.email || '', hidden: true });
  const meter = el('div', 'wwmeter', el('span', '', el('i')), el('small')); meter.hidden = true;
  een.addEventListener('input', () => wwSterkte(een.value, meter));
  const form = el('form', 'wwform', mail, el('label', '', 'Nieuw wachtwoord (minstens 8 tekens)', een), meter, el('label', '', 'Herhaal het wachtwoord', twee), el('button', 'knop', 'Wachtwoord instellen'), status);
  const gelijk = () => { twee.setCustomValidity(twee.value && een.value !== twee.value ? 'De twee wachtwoorden zijn niet gelijk.' : ''); if (twee.validity.valid) toonVeldFout(twee, ''); };
  een.addEventListener('input', gelijk); twee.addEventListener('input', gelijk);
  form.onsubmit = e => { e.preventDefault(); return metSlot(form.querySelector('.knop'), () => bewaarWw(e)); };
  const bewaarWw = async e => {
    if (een.value !== twee.value) { status.textContent = 'De twee wachtwoorden zijn niet gelijk.'; return; }
    status.textContent = 'Bewaren…';
    let { error } = await db.auth.updateUser({ password: een.value, data: { wachtwoord: true } });
    // "Zelfde als het vorige" betekent dat er al een was: dat enkel nog onthouden.
    if (error && /different from the old/i.test(error.message)) ({ error } = await db.auth.updateUser({ data: { wachtwoord: true } }));
    if (error) { status.textContent = 'Niet gelukt: ' + vertaal(error.message); return; }
    form.reset();
    toast('Wachtwoord ingesteld. Meld je nu op je gsm aan.');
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
const PRIVACY = '2026-12-15.2';
// Wat er bij de laatste wijziging veranderde, in één zin. Samen met PRIVACY aanpassen.
const PRIVACY_NIEUW = 'Nieuw: bestanden en foto’s delen in een groep (chat, map en taken). Alle leden van die groep zien ze. Een gemeld bestand kan de beheerder bekijken. Eerder: groepen en chat. Je kan met klasgenoten chatten en dingen delen via een uitnodigingscode. Wat je daar zet, zien de leden van die groep. Een gemeld bericht kan de beheerder lezen.';
const privacyLink = () => Object.assign(el('a', '', 'privacyverklaring'), { href: 'privacy.html', target: '_blank' });
const NIVEAUS = { secundair: ['Secundair', 'Punten uit Smartschool, rooster en taken'], hogeschool: ['Hogeschool', 'Studiepunten, punten op 20, 2e zit'], universiteit: ['Universiteit', 'Studiepunten, punten op 20, 2e zit'] };
const hogerUitleg = () => [el('p', '', el('b', '', 'Gemiddelde: '), 'op 20, elk vak weegt volgens zijn studiepunten. Een 2e zit vervangt de 1e.'),
  el('p', '', el('b', '', 'Geslaagd: '), 'vanaf 10/20. Een getolereerd vak vink je zelf aan, want die regels verschillen per opleiding.'),
  el('p', '', el('b', '', 'Studierendement: '), 'behaalde studiepunten ten opzichte van de vakken die al een punt hebben.')];
let wizard = null; // { stap, w: de keuzes }
function naStartNodig() { if (wizard && inst.ingesteld && !wizard.zelf) sluitInstel(); } // op een ander toestel al gedaan
async function naStart() {
  if (!geladen || $('installeer').open) return;
  if (!inst.ingesteld || (!inst.school && scholen?.length) || inst.akkoord !== PRIVACY) return instellen();
  if (!uitlegWeg()) await toonUitleg();
}
const normaal = s => `${s.afkorting || s.naam} rekent normaal ${s.dw}% dagelijks werk en ${100 - s.dw}% proefwerken.`;
function kiesSchool(s) { wizard.w.school = s.id; if (s.dw !== null && s.dw !== undefined) wizard.w.aandeel = s.dw; }
function schoolKeuze() {
  const w = wizard.w;
  if (!scholen) return [el('p', '', 'De lijst met scholen kon niet geladen worden. Je kan verder en je school later kiezen bij Profiel.')];
  const lijstje = el('div', 'keuzes schoollijst');
  const toon = () => {
    const q = (wizard.zoek || '').trim().toLowerCase();
    const l = scholen.filter(s => s.niveau === w.niveau && `${s.naam} ${s.afkorting} ${s.gemeente}`.toLowerCase().includes(q));
    lijstje.replaceChildren(...l.map(s => { const k = knop('keus', () => { kiesSchool(s); toon(); }, el('b', '', s.naam), el('small', 'mut', [s.afkorting, s.gemeente, s.status === 'wacht' && 'wacht op goedkeuring'].filter(Boolean).join(' · '))); k.setAttribute('aria-pressed', w.school === s.id); return k; }));
    if (!l.length) lijstje.append(leeg('Geen school gevonden.'));
  };
  const zoekv = el('input'); Object.assign(zoekv, { type: 'search', placeholder: 'Zoek op naam of gemeente', value: wizard.zoek || '', ariaLabel: 'Zoek je school' });
  zoekv.oninput = () => { wizard.zoek = zoekv.value; toon(); };
  toon();
  return [zoekv, lijstje, el('div', 'nietbij', el('span', 'mut', 'Staat je school er niet bij?'), knop('knop stil', () => { wizard.nieuw = { naam: wizard.zoek || '', gemeente: '', dw: '' }; tekenInstel(1); }, '+ School toevoegen'))];
}
function schoolFormulier(hoger) {
  const n = wizard.nieuw;
  const veld = (sleutel, naam, extra) => { const i = el('input'); Object.assign(i, { value: n[sleutel], ...extra }); i.oninput = () => n[sleutel] = i.value; return el('label', '', naam, i); };
  return [veld('naam', 'Naam van de school', { maxLength: 100 }), veld('gemeente', 'Gemeente', { maxLength: 60 }),
    hoger ? null : veld('dw', 'Aandeel dagelijks werk in % (leeg als je het niet weet)', { type: 'number', min: 0, max: 100, inputMode: 'numeric' })];
}
async function voegSchoolToe(knopje, meld) {
  const n = wizard.nieuw, niveau = wizard.w.niveau, naam = n.naam.trim(), dw = String(n.dw).trim() === '' ? null : Math.round(Number(n.dw));
  if (naam.length < 2) return meld('Vul de naam van je school in.');
  if (dw !== null && !(dw >= 0 && dw <= 100)) return meld('Het aandeel moet tussen 0 en 100 liggen.');
  let s = scholen.find(x => x.niveau === niveau && x.naam.toLowerCase() === naam.toLowerCase());
  if (!s) {
    knopje.disabled = true;
    const { data, error } = await db.from('scholen').insert({ naam, gemeente: n.gemeente.trim(), niveau, dw: niveau === 'secundair' ? dw : null }).select('id,naam,afkorting,gemeente,niveau,dw,status').single();
    knopje.disabled = false;
    if (error) return meld(/row-level security/i.test(error.message) ? 'Je hebt al vijf scholen die op goedkeuring wachten.' : 'Niet gelukt: ' + error.message);
    scholen.push(s = data);
  }
  kiesSchool(s); wizard.nieuw = null; wizard.zoek = ''; tekenInstel(-1);
}
function akkoordVeld() {
  const i = el('input'); Object.assign(i, { type: 'checkbox', checked: wizard.w.akkoord }); i.onchange = () => wizard.w.akkoord = i.checked;
  return el('label', 'keuze akkoord', i, el('span', '', ' Ik ben 13 jaar of ouder, heb de ', privacyLink(), ' gelezen en ga akkoord.'));
}
function sluitInstel() { wizard = null; $('instel').close(); }
function instellen() {
  wizard = { stap: 0, zelf: !!inst.ingesteld, w: { niveau: inst.niveau || '', school: inst.school || '', naam: inst.naam || '', klas: inst.klas || '', jaar: inst.jaar || '', aandeel: inst.aandeel, thema: inst.thema || '', sem1: inst.sem1 || '', sem2: inst.sem2 || '', akkoord: inst.akkoord === PRIVACY } };
  if (wizard.zelf && inst.niveau && !inst.school) wizard.stap = 1; // enkel de school ontbreekt nog
  else if (wizard.zelf && inst.akkoord !== PRIVACY) wizard.enkelAkkoord = true; // enkel het akkoord ontbreekt nog
  if (!wizard.zelf && !wizard.enkelAkkoord && !wizard.stap) wizard.start = true;
  wizard.enkelAkkoord ? tekenAkkoord() : wizard.start ? tekenStart() : tekenInstel();
  if (!$('instel').open) $('instel').showModal();
}
// Een gewijzigde privacyverklaring: enkel opnieuw aanvaarden, niet alles opnieuw instellen.
const CHEVRON = 'M15 5l-7 7 7 7';
function ronderug(actie) { const b = knop('terugrond', actie, ikoon(CHEVRON)); b.setAttribute('aria-label', 'Terug'); return b; }
function tekenStart() {
  const d = $('instel');
  const form = el('form', 'instelstap startscherm van-rechts', el('div', 'startmidden', Object.assign(el('img', 'startlogo'), { src: 'icoon180.png', alt: '', width: 96, height: 96 }), el('h3', '', 'Gradus'), el('p', 'startsub', 'Je punten, rooster en taken op één plek.')),
    el('div', 'knoppen', el('button', 'knop', 'Begin'), el('p', 'mut kleinnoot', 'Je bent 13 jaar of ouder en gaat akkoord met de ', privacyLink(), '.')));
  form.onsubmit = e => { e.preventDefault(); wizard.start = false; tekenInstel(1); };
  d.replaceChildren(form);
}
function afsluitScherm(naam, klaarFn) {
  const d = $('instel');
  const draai = el('div', 'draaier'); for (let i = 0; i < 8; i++) draai.append(el('i'));
  d.replaceChildren(el('div', 'instelstap afsluit van-rechts', el('div', 'startmidden', Object.assign(el('img', 'startlogo'), { src: 'icoon180.png', alt: '', width: 80, height: 80 }), el('h3', '', 'Hey ' + (naam || '') + ','), el('p', 'startsub', 'We zetten alles voor je klaar'), draai)));
  setTimeout(() => {
    const f = el('form', 'instelstap afsluit van-rechts', el('div', 'startmidden', Object.assign(el('img', 'startlogo kleiner'), { src: 'icoon180.png', alt: '', width: 64, height: 64 }), el('h3', '', 'Je bent klaar.'), el('p', 'startsub', 'Open Gradus om te beginnen.')), el('div', 'knoppen', el('button', 'knop', 'Naar Gradus →')));
    f.onsubmit = e => { e.preventDefault(); klaarFn(); };
    d.replaceChildren(f); f.querySelector('button').focus({ preventScroll: true });
  }, 2200);
}
function tekenAkkoord() {
  const d = $('instel'), i = el('input'); i.type = 'checkbox';
  const kop = el('h3', '', 'Onze privacyverklaring is aangepast'); kop.id = 'insteltitel'; kop.tabIndex = -1; kop.autofocus = true;
  const verder = el('button', 'knop', 'Akkoord');
  const form = el('form', 'instelstap', kop, el('p', '', PRIVACY_NIEUW),
    el('label', 'keuze akkoord', i, el('span', '', ' Ik heb de ', privacyLink(), ' gelezen en ga akkoord.')),
    el('div', 'knoppen', knop('knop stil', () => { sluitInstel(); db.auth.signOut({ scope: 'local' }); }, 'Afmelden'), verder));
  form.noValidate = true;
  form.onsubmit = async e => {
    e.preventDefault();
    form.querySelector('.fout-tekst')?.remove();
    if (!i.checked) return form.append(el('p', 'fout-tekst rood', 'Vink eerst aan dat je akkoord gaat.'));
    verder.disabled = true;
    try { await bewaarInst({ akkoord: PRIVACY }); sluitInstel(); teken(); }
    catch (err) { verder.disabled = false; form.append(el('p', 'fout-tekst rood', 'Niet gelukt: ' + err.message)); }
  };
  d.replaceChildren(el('div', 'merk', Object.assign(el('img'), { src: 'icoon48.png', alt: '', width: 30, height: 30 }), el('b', '', 'Gradus')), form);
  if (!d.open) d.showModal();
}
function tekenInstel(richting = 1) {
  if (!wizard || wizard.enkelAkkoord) return;
  const d = $('instel'), w = wizard.w, hoger = w.niveau === 'hogeschool' || w.niveau === 'universiteit';
  const stappen = ['niveau', 'school', 'jij', 'punten', ...(hoger ? [] : ['smartschool']), 'uiterlijk', ...(aan('meldingen') ? ['meldingen'] : [])];
  const stap = stappen[wizard.stap], laatste = wizard.stap === stappen.length - 1;
  const ga = n => { wizard.stap += n; tekenInstel(n); };
  const veld = (sleutel, naam, extra) => { const i = el('input'); Object.assign(i, { value: w[sleutel], maxLength: 60, ...extra }); i.oninput = () => w[sleutel] = i.value; return el('label', '', naam, i); };
  const keuzes = (opties, sleutel, na) => el('div', 'keuzes', ...opties.map(([waarde_, titel, uitleg]) => { const k = knop('keus', () => { w[sleutel] = waarde_; na?.(); tekenInstel(0); }, el('b', '', titel), uitleg ? el('small', 'mut', uitleg) : null); k.setAttribute('aria-pressed', w[sleutel] === waarde_); return k; }));
  let titel, inhoud;
  if (stap === 'niveau') { titel = 'Waar studeer je?'; inhoud = [keuzes(Object.entries(NIVEAUS).map(([k, [t, u]]) => [k, t, u]), 'niveau', () => { if (schoolVan(w.school)?.niveau !== w.niveau) w.school = ''; })]; }
  if (stap === 'school') { titel = wizard.nieuw ? 'School toevoegen' : 'Op welke school zit je?'; inhoud = wizard.nieuw ? schoolFormulier(hoger) : schoolKeuze(); }
  if (stap === 'jij') { titel = 'Wie ben je?'; inhoud = [veld('naam', 'Voornaam', { required: true, autocomplete: 'given-name' }),
    ...(hoger ? [veld('klas', 'Opleiding', { placeholder: 'bv. Bio-ingenieur' }), veld('jaar', 'Jaar', { placeholder: 'bv. 1e bachelor' })] : [veld('klas', 'Klas', { placeholder: 'bv. 5BTCSW1' })]),
    akkoordVeld()]; }
  if (stap === 'punten') {
    titel = 'Je punten';
    if (hoger) inhoud = [...hogerUitleg(), el('details', 'meerweten', el('summary', '', 'Semesterdatums nakijken'), ...semesterVelden(w))];
    else {
      const bereik = el('input'); Object.assign(bereik, { type: 'range', min: 0, max: 100, step: 5, value: w.aandeel, ariaLabel: 'Aandeel dagelijks werk' });
      const tekst = () => `Dagelijks werk ${w.aandeel}% · proefwerken ${100 - w.aandeel}%`, b = el('b', 'verdeling', tekst());
      bereik.oninput = () => { w.aandeel = Number(bereik.value); b.textContent = tekst(); };
      const sch = schoolVan(w.school);
      inhoud = [el('p', '', sch?.dw !== null && sch?.dw !== undefined ? normaal(sch) + ' Pas het enkel aan als het bij jou anders is.' : 'Hoe weegt jouw school dagelijks werk en proefwerken?'), b, bereik, el('p', 'mut', 'Weet je het niet? Laat 40/60 staan, je kan het later aanpassen.'), el('details', 'meerweten', el('summary', '', 'Semesterdatums nakijken'), ...semesterVelden(w))];
    }
  }
  if (stap === 'smartschool') {
    titel = 'Koppel Smartschool';
    inhoud = [el('p', '', 'De Gradus-extensie zet je punten, rooster, taken en bestanden vanzelf in de app.'),
      gekoppeld ? el('p', 'klaarregel', '✓ Al gekoppeld') : extensie ? el('div', 'knoppen', knop('knop', koppel, 'Koppel extensie'))
        : el('ol', '', ...['Open Gradus op je laptop in Chrome, met de Gradus-extensie aan.', 'Meld je in Chrome aan bij Smartschool.', 'Klik bij Profiel op "Koppel extensie".'].map(t => el('li', '', t))),
      gekoppeld || extensie ? null : el('p', 'mut', 'Dit kan ook later.')];
  }
  if (stap === 'uiterlijk') {
    titel = 'Hoe wil je Gradus zien?';
    const zet = () => zetThema(w.thema);
    const op = installStappen();
    inhoud = [keuzes([['', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']], 'thema', zet),
      ...(op ? [el('h4', '', 'Zet Gradus op je beginscherm'), el('ol', '', ...op.map(t => el('li', '', t)))] : [])];
  }
  if (stap === 'meldingen') { titel = 'Meldingen'; inhoud = meldStap(); }
  const klaar = async knopje => {
    knopje.disabled = true;
    try {
      await bewaarInst({ niveau: w.niveau, school: w.school, naam: w.naam.trim(), klas: w.klas.trim(), jaar: hoger ? w.jaar.trim() : '', aandeel: w.aandeel, thema: w.thema, ...semWaarden(w), ingesteld: true, akkoord: PRIVACY });
      const einde = () => { sluitInstel(); periode = huidigSemester(); scherm = (hoger && !mijnVakken().length ? 'punten' : 'vandaag'); teken(); };
      wizard.zelf ? einde() : afsluitScherm(w.naam.trim(), einde);
    } catch (e) { knopje.disabled = false; toastIn('Niet gelukt: ' + e.message); }
  };
  const toastIn = t => { d.querySelector('.fout-tekst')?.remove(); d.querySelector('form').append(el('p', 'fout-tekst rood', t)); };
  const verder = el('button', 'knop', wizard.nieuw && stap === 'school' ? 'Toevoegen' : laatste ? 'Klaar' : 'Volgende');
  const form = el('form', 'instelstap' + (richting ? (richting > 0 ? ' van-rechts' : ' van-links') : ''),
    el('h3', '', titel), ...inhoud.filter(Boolean),
    el('div', 'knoppen', wizard.zelf && !wizard.nieuw && !wizard.stap ? knop('knop stil', () => { document.documentElement.dataset.thema = inst.thema || ''; sluitInstel(); }, 'Annuleer') : null, verder));
  form.noValidate = true;
  const geldig = () => wizard.nieuw && stap === 'school' ? true : stap === 'niveau' ? !!w.niveau : stap === 'school' ? !(scholen && !w.school) : stap === 'jij' ? !!(w.naam.trim() && w.akkoord) : true;
  const verderTekst = verder.textContent, reden = () => stap === 'niveau' ? 'Kies waar je studeert' : stap === 'school' ? 'Kies je school' : !w.naam.trim() ? 'Vul je voornaam in' : 'Vink het akkoord aan';
  const bijwerk = () => { if (wizard) { verder.disabled = !geldig(); verder.textContent = verder.disabled ? reden() : verderTekst; } }; // grijs? dan zegt de knop waarom
  form.addEventListener('input', bijwerk); form.addEventListener('change', bijwerk); form.addEventListener('click', () => setTimeout(bijwerk, 0)); bijwerk();
  form.onsubmit = e => {
    e.preventDefault();
    if (stap === 'niveau' && !w.niveau) return toastIn('Kies eerst waar je studeert.');
    if (stap === 'school' && wizard.nieuw) return voegSchoolToe(verder, toastIn);
    if (stap === 'school' && scholen && !w.school) return toastIn('Kies je school, of voeg ze toe.');
    if (stap === 'jij' && !w.naam.trim()) return toastIn('Vul je voornaam in.');
    if (stap === 'jij' && !w.akkoord) return toastIn('Vink aan dat je 13 jaar of ouder bent en akkoord gaat.');
    laatste ? klaar(verder) : ga(1);
  };
  const h = form.querySelector('h3'); h.tabIndex = -1; h.id = 'insteltitel';
  const bolletjes = el('div', 'stappen', ...stappen.map((_, i) => el('i', i <= wizard.stap ? 'aan' : '')));
  bolletjes.setAttribute('aria-label', `Stap ${wizard.stap + 1} van ${stappen.length}`);
  const terug = (wizard.nieuw || wizard.stap > 0 || !wizard.zelf) ? ronderug(() => { if (wizard.nieuw) { wizard.nieuw = null; tekenInstel(-1); } else if (wizard.stap === 0) { wizard.start = true; tekenStart(); } else ga(-1); }) : el('span', 'terugrond leeg');
  d.replaceChildren(el('div', 'merk', terug, bolletjes, el('small', 'mut stapnr', `${wizard.stap + 1} van ${stappen.length}`)), form);
  if (d.open && richting) { const inv = form.querySelector('input:not([type=checkbox]):not([type=range])'); (inv && stap !== 'school' ? inv : h).focus({ preventScroll: true }); }
}
$('instel').oncancel = e => { if (!wizard?.zelf || wizard.enkelAkkoord) e.preventDefault(); else sluitInstel(); };

// ---------- uitleg bij het openen ----------
const WEG = 'gradus-uitleg-weg';
const uitlegWeg = () => { try { return localStorage.getItem(WEG) === '1'; } catch (_) { return false; } };
let laatstOpgehaald = null, gekoppeld = null; // null = nog niet gekend
function wanneer(s) {
  const d = new Date(s), dagen = Math.round((dag0(new Date()) - dag0(d)) / 864e5);
  return (dagen === 0 ? 'vandaag' : dagen === 1 ? 'gisteren' : d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' })) + ' om ' + klok(minuten(d));
}
async function leesKoppeling() {
  const { data, error } = await db.from('koppelingen').select('laatst').maybeSingle();
  if (error) return;
  gekoppeld = !!data; laatstOpgehaald = data?.laatst || null;
}
async function toonUitleg() {
  await leesKoppeling();
  if (!$('venster').open && !$('installeer').open && !$('instel').open && !isHoger()) { tekenUitleg(); toonDialoog($('venster')); }
}
function tekenUitleg() {
  const d = $('venster');
  delete d.dataset.ophalen;
  const niet = el('input'); Object.assign(niet, { type: 'checkbox', checked: uitlegWeg() });
  niet.onchange = () => { try { localStorage.setItem(WEG, niet.checked ? '1' : '0'); } catch (_) {} };
  const sluit = () => d.close();
  const stappen = extensie
    ? [gekoppeld ? 'De extensie is gekoppeld. Ze haalt vanzelf op zolang Chrome openstaat.' : 'De extensie staat klaar. Klik op "Koppel extensie".', 'Zorg dat je in Chrome bij Smartschool aangemeld bent.']
    : ['Open Gradus op je laptop in Chrome, met de Gradus-extensie aan.', 'Meld je in Chrome aan bij Smartschool.', 'Klik hier of bij Profiel op "Koppel extensie".'];
  d.replaceChildren(...[
    el('h3', '', 'Haal je gegevens uit Smartschool'),
    el('p', '', 'De Gradus-extensie zet je punten, rooster, taken, berichten en bestanden vanzelf in deze app.'),
    el('ol', '', ...stappen.map(t => el('li', '', t))),
    laatstOpgehaald && el('p', 'mut', 'Laatst opgehaald: ' + new Date(laatstOpgehaald).toLocaleString('nl-BE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })),
    el('div', 'knoppen',
      extensie && !gekoppeld && knop('knop', koppel, 'Koppel extensie'),
      extensie && gekoppeld && knop('knop', haalNu, 'Nu ophalen'),
      extensie && gekoppeld && knop('knop stil', koppel, 'Opnieuw koppelen'),
      !extensie && !gekoppeld && knop('knop', () => { sluit(); scherm = 'profiel'; teken(); }, 'Naar Profiel'),
      knop('knop stil', sluit, 'Sluiten')),
    el('label', 'keuze', niet, ' Niet meer tonen')].filter(Boolean));
  d.dataset.uitleg = '1';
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
  if (!actief || !actief.offsetWidth) { b?.remove(); doos.classList.remove('met-balk'); return; }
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
  const nav = document.querySelector('nav');
  if (nav) zetBalk(nav, 'nav', [...nav.querySelectorAll('button[aria-current], .navmeer.actief')].find(k => k.offsetWidth));
  $('scherm')?.querySelectorAll('.seg').forEach((s, i) => zetBalk(s, `${scherm}#${i}`, s.querySelector('button[aria-pressed=true]')));
}
addEventListener('resize', () => { balkStand.delete('nav'); requestAnimationFrame(balken); });
function menu() {
  // Alleen de knoppen vervangen: de schuivende indicator blijft staan en glijdt rustig verder.
  const navEl = document.querySelector('nav');
  navEl.querySelectorAll(':scope > button').forEach(x => x.remove());
  navEl.append(...Object.keys(ICONEN).filter(zichtbaar).map(n => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONEN[n]); p.setAttribute('pathLength', '1'); svg.append(p);
    const k = knop('', () => { if (naIngedrukt()) return; scherm = n; zoek = ''; detail = false; profielPagina = null; teken(); naarHoogte(0); const s = $('scherm'); s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); }, svg, el('span', '', n === 'bestanden' ? 'Vakken' : n[0].toUpperCase() + n.slice(1)));
    if (n === scherm) k.setAttribute('aria-current', 'page');
    k.dataset.scherm = n; metMenu(k, () => navSnel(n)); if (!hoofdTabs().includes(n)) k.classList.add('inmeer');
    if (n === 'examens') k.classList.add('enkel-breed'); // op de gsm open je ze via Vandaag
    if (SCHERMFUNCTIE[n] && !aan(SCHERMFUNCTIE[n])) k.classList.add('grijs');
    const koppelNodig = gekoppeld === false && !isHoger();
    if (n === 'profiel' && koppelNodig) { k.append(el('i', 'bolletje', '!')); k.setAttribute('aria-label', 'Profiel: koppel de extensie'); }
    return k;
  }), meerTab());
  balken();
}
// Opnieuw tekenen op hetzelfde scherm mag de lijsten niet terug naar boven laten springen.
let getekend = '';
function tekenInhoud() {
  const stand = getekend === scherm ? [...$('scherm').querySelectorAll('.lijst')].map(l => l.scrollTop) : [];
  const taakStand = getekend === scherm ? $('scherm').querySelector('.takenlijst')?.scrollTop : 0;
  const oud = getekend === scherm && $('scherm').querySelector('.rooster-kader');
  const links = oud && oud.dataset.week === String(week) ? oud.scrollLeft : null;
  const getypt = getekend === scherm && $('wachtwoordkaart');
  const flipOud = getekend === scherm ? new Map([...$('scherm').querySelectorAll('[data-flip]')].map(n => [n.dataset.flip, n.getBoundingClientRect()])) : null;
  const functie = SCHERMFUNCTIE[scherm];
  $('scherm').replaceChildren(...(functie && !aan(functie) ? [binnenkort(functie)] : SCHERMEN[scherm].teken()).filter(Boolean));
  if (getypt && [...getypt.querySelectorAll('input[type=password]')].some(i => i.value)) $('wachtwoordkaart').replaceWith(getypt);
  $('scherm').querySelectorAll('.lijst').forEach((l, i) => { l.scrollTop = stand[i] || 0; });
  if (taakStand && $('scherm').querySelector('.takenlijst')) $('scherm').querySelector('.takenlijst').scrollTop = taakStand;
  if (links !== null) requestAnimationFrame(() => { const k = $('scherm').querySelector('.rooster-kader'); if (k) k.scrollLeft = links; });
  const sl = scherm + (scherm === 'groepen' && typeof gr !== 'undefined' ? '|' + (gr.open || '') + '|' + (gr.tab || '') : '');
  if (getekend !== scherm || getekendSl !== sl) speelBinnen(getekend !== scherm);
  const kwamVanSkelet = !flipOud && !getekend;
  getekend = scherm; getekendSl = sl;
  balken();
  if (kwamVanSkelet) $('scherm').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  if (flipOud?.size) glijdNaar(flipOud);
  rolCijfers(scherm);
}
// Rijen die van plaats veranderen glijden naar hun nieuwe plek; nieuwe rijen verschijnen zacht.
function glijdNaar(oud) {
  $('scherm').querySelectorAll('[data-flip]').forEach(n => {
    const o = oud.get(n.dataset.flip), r = n.getBoundingClientRect();
    if (!o) { n.animate([{ opacity: 0, transform: rustig() ? 'none' : 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); return; }
    const dx = o.left - r.left, dy = o.top - r.top;
    if (rustig() || Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(.2,.8,.3,1)' });
  });
}
let binnenTijd, getekendSl;
function speelBinnen(nieuwScherm = true) {
  const s = $('scherm');
  clearTimeout(binnenTijd);
  s.classList.remove('binnen'); void s.offsetWidth; // opnieuw starten
  s.querySelectorAll('.kaart,.les,.taak,.tegel,.agenda-vlak,.item,.plankop').forEach((e, i) => e.style.setProperty('--i', Math.min(i, 10)));
  s.classList.add('binnen');
  binnenTijd = setTimeout(() => s.classList.remove('binnen'), 1100);
  if (nieuwScherm) [...document.querySelectorAll('nav button[aria-current]')].forEach(k => k.classList.add('pop'));
}
// golfje vanaf de plek waar je klikt of tikt
document.addEventListener('pointerdown', e => {
  const k = e.target.closest('.knop, nav button, .seg button');
  if (!k || k.disabled) return;
  const r = k.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, g = el('span', 'golf');
  g.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  k.append(g);
  setTimeout(() => g.remove(), 600);
});
const blok = k => el('i', k);
const alsApp = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
document.documentElement.classList.toggle('app-modus', alsApp);
// iOS-app: ligt de pagina korter dan het scherm (thuisbalk), dan meten we dat stuk en vullen het op.
const meetGat = () => {
  if (!alsApp) return;
  const g = screen.height - innerHeight;
  document.documentElement.style.setProperty('--gat', (matchMedia('(orientation:portrait)').matches && g > 0 && g < 60 ? Math.round(g) : 0) + 'px');
};
meetGat(); addEventListener('resize', meetGat); addEventListener('orientationchange', () => setTimeout(meetGat, 300));
// Als app op de gsm schuift niet de pagina maar <main>.
const schuiver = () => getComputedStyle(document.querySelector('main')).position === 'fixed' ? document.querySelector('main') : document.scrollingElement;
const naarHoogte = y => schuiver().scrollTo(0, y);
// Scroll op gsm tot een kaart net onder de vaste titelbalk staat, niet eronder verstopt.
function naarDeel(wat) {
  const k = $('scherm').querySelector(wat), s = schuiver(); if (!k) return;
  const balk = $('minititel')?.offsetHeight || 0;
  s.scrollTo({ top: s.scrollTop + k.getBoundingClientRect().top - balk - 8, behavior: rustig() ? 'auto' : 'smooth' });
}
const skelet = () => skeletVan(scherm);
function teken() {
  if (!geladen) { // nog niets binnen: geen lege cijfers tonen
    menu(); $('titel').textContent = SCHERMEN[scherm].titel; $('acties').replaceChildren(); $('wwmelding').hidden = true;
    $('scherm').replaceChildren(skelet()); getekend = null; $('bel').hidden = true; return;
  }
  if (!zichtbaar(scherm)) scherm = 'vandaag';
  if (scherm !== 'profiel') profielPagina = null;
  zetThema(inst.thema || '');
  document.documentElement.dataset.beweging = inst.beweging || '';
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = inst.thema === 'donker' ? '#0a0b14' : inst.thema === 'licht' ? '#dde0f0' : m.media.includes('dark') ? '#0a0b14' : '#dde0f0');
  document.body.dataset.scherm = scherm;
  menu();
  $('titel').textContent = scherm === 'vandaag' && inst.naam ? 'Dag ' + inst.naam.split(' ')[0] : SCHERMEN[scherm].titel;
  if (scherm === 'agenda') $('titel').append(weekKiezer());
  $('acties').replaceChildren(...((!SCHERMFUNCTIE[scherm] || aan(SCHERMFUNCTIE[scherm])) && SCHERMEN[scherm].acties?.() || []));
  $('wwmelding').hidden = true;
  tekenInhoud();
  tekenBel(); kleineTitel(); tekenPlus();
  tekenOnderhoud();
  loopTimer();
}
$('timerpil').onclick = () => { scherm = 'focus'; detail = false; teken(); naarHoogte(0); };
$('onderhoudafmelden').onclick = () => db.auth.signOut({ scope: 'local' });
$('onderhoudopnieuw').onclick = () => ververs();
$('wwmelding').onclick = naarWachtwoord;
maakBlad($('venster'));
$('zoekknop').onclick = openPalet;
$('bel').onclick = () => doe(async () => { await laadNotis(); notiVenster(); });

// ---------- rapporten (uit Skore, via de extensie) ----------
let gekozenRapport = '';
function rapportScherm() {
  const alle = lijst('rapport').sort((x, y) => (y.datum || '').localeCompare(x.datum || ''));
  // Standaard het laatste rapport dat al uit is; anders het eerste.
  if (!alle.some(r => r.id === gekozenRapport)) gekozenRapport = (alle.find(r => !r.datum || Date.parse(r.datum) <= Date.now()) || alle[0]).id;
  const r = alle.find(x => x.id === gekozenRapport);
  const totaal = v => v.pct ?? v.dw;
  const kiezer = alle.length > 1 && el('div', 'seg rapportkies', ...alle.map(x => { const k = knop('', () => { gekozenRapport = x.id; teken(); }, x.naam || x.titel); k.setAttribute('aria-pressed', x.id === r.id); return k; }));
  const kop = el('section', 'kaart rapportkop', el('div', 'rij', el('div', '', el('h3', '', r.naam || r.titel), el('p', 'mut', [r.klas, r.schooljaar, r.datum && new Date(r.datum).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · '))),
    r.link && Object.assign(el('a', 'knop stil', 'Origineel rapport'), { href: r.link, target: '_blank', rel: 'noopener' })));
  const kolom = (naam, w) => el('span', 'rapkol', w === null || w === undefined ? '–' : pct(w));
  const rijen = r.vakken.filter(v => v.dw !== null || v.pw !== null || v.pct !== null);
  const tabel = kaart('Cijfers per vak',
    el('div', 'raprij raphoofd mut', el('span', '', 'Vak'), el('span', 'rapkol', 'DW'), el('span', 'rapkol', 'PW'), el('span', 'rapkol', 'Tot.'), el('span', 'rapkol', 'Doel')),
    ...(rijen.length ? rijen.map(v => {
      const t = totaal(v), d = doelVak(v.naam), a = alarm(t, 50, d);
      const verschil = d && t !== null && t !== undefined ? el('small', 'rapverschil ' + (t >= d ? 'boven' : 'onder'), (t >= d ? '+' : '−') + Math.abs(Math.round(t - d))) : null;
      return el('div', 'raprij', el('b', 'naam', stip(v.naam), v.naam), kolom('DW', v.dw), kolom('PW', v.pw),
        el('b', 'rapkol w-' + (a || 'goed'), pct(t)), el('span', 'rapkol', d ? el('span', '', pct(d), verschil) : '–'));
    }) : [leeg('Nog geen cijfers op dit rapport.')]));
  const commentaar = r.vakken.filter(v => v.opmerking);
  const tekst = (titel, t) => t ? kaart(titel, el('p', 'rapporttekst', t)) : null;
  return [kiezer, kop, tabel,
    commentaar.length ? kaart('Opmerkingen per vak', ...commentaar.map(v => el('div', 'rapopm', el('b', '', stip(v.naam), v.naam), el('p', 'rapporttekst', v.opmerking)))) : null,
    tekst('Titulariscommentaar', r.titularis), tekst('Klassenraad', r.klassenraad),
    r.afwezig?.length ? kaart('Afwezigheden', el('div', 'rapafw', ...r.afwezig.map(x => el('span', 'label', x.naam + ': ' + x.aantal)))) : null].filter(Boolean);
}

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
  s.classList.toggle('fout', !!mis);
  if (!s.hidden) {
    s.querySelector('.ring').style.setProperty('--p', actief ? v.pct : 100);
    s.querySelector('b').textContent = actief ? v.pct + '%' : '!';
    s.querySelector('span').textContent = actief ? v.stap : 'Niet alles gelukt';
    s.querySelector('small').textContent = actief ? 'Je kan gewoon verder werken.' : v.fouten.join(' · ');
  }
  volgOphalen(v);
  if (bezig && !actief) ververs();
  bezig = actief;
}
addEventListener('message', e => {
  if (BEKIJK || e.source !== window || e.origin !== location.origin) return;
  if (e.data?.gradus === 'extensie') { const nieuw = !extensie; extensie = true; if (e.data.voortgang) voortgang(e.data.voortgang); if (nieuw && gebruiker && scherm === 'profiel') teken(); if (nieuw && $('venster').open && $('venster').dataset.uitleg) tekenUitleg(); if (nieuw && wizard) tekenInstel(0); }
  if (e.data?.gradus === 'gekoppeld') { gekoppeld = true; teken(); if (wizard) tekenInstel(0); }
  if (e.data?.gradus === 'gekoppeld') { toast('Gekoppeld.'); if ($('venster').dataset.uitleg) $('venster').close(); }
  if (e.data?.gradus === 'voortgang') voortgang(e.data.voortgang);
});
// Gegevens verschijnen vanzelf: om de paar tellen een kleine vraag of er iets veranderd is.
let gezienStand = null, tekenNodig = false, kijkt = false;
async function peil() {
  const [a, b, c, d, e, f] = await Promise.all([
    db.from('items').select('bijgewerkt', { count: 'exact' }).order('bijgewerkt', { ascending: false }).limit(1),
    db.from('instellingen').select('data').maybeSingle(),
    db.from('koppelingen').select('laatst').maybeSingle(),
    db.from('schakelaars').select('bereik,doel,functie,stand'),
    db.from('app_info').select('onderhoud,onderhoud_tekst').maybeSingle(),
    db.from('notificaties').select('id,gelezen').order('id', { ascending: false }).limit(5)]);
  return a.error || b.error || c.error ? null : vast([a.count, a.data?.[0]?.bijgewerkt, b.data?.data, !!c.data, c.data?.laatst, d.data, e.data, f.data]);
}
// Niet hertekenen onder je vingers: wacht tot het venster dicht is en je niet typt.
const magTekenen = () => !keuzelijstOpen() && !document.querySelector('.rijacties,.veegt,#snelplus.open') && (!$('venster').open || $('venster').dataset.ophalen) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
async function ververs() {
  if (!gebruiker) return;
  try {
    if (BEKIJK) { await laad(); tekenNodig = !magTekenen(); if (!tekenNodig) teken(); return; }
    // Alles tegelijk: zodra je items er zijn tekenen we, de rest vult daarna aan.
    const eerstKeer = !geladen;
    const standVraag = peil().catch(() => null), rest = laadRest(), koppeling = leesKoppeling();
    await laadKern();
    if (eerstKeer) { tekenNodig = !magTekenen(); if (!tekenNodig) teken(); }
    await rest; await koppeling;
    if (eerstKeer) periode = huidigSemester(); // pas nu zijn de semesterdata van je school bekend
    const stand = await standVraag;
    zetLaadFout('');
    gezienStand = stand;
    naStartNodig();
    tekenNodig = !magTekenen();
    if (!tekenNodig) teken();
  } catch (e) {
    zetLaadFout(e.message);
    if (!geladen && gebruiker) $('scherm').replaceChildren(el('section', 'kaart', el('p', '', 'Je gegevens konden niet geladen worden. Controleer je internet.'), knop('knop', () => { teken(); ververs(); }, 'Opnieuw proberen')));
  }
}
async function kijk() {
  if (!gebruiker || BEKIJK || document.hidden || kijkt || bezig) return;
  kijkt = true;
  try {
    const stand = await peil();
    if (stand && stand !== gezienStand) await ververs();
    else if (tekenNodig && magTekenen()) { tekenNodig = false; teken(); }
  } catch (_) {} // even geen verbinding: volgende keer beter
  kijkt = false;
}
setInterval(kijk, 15000);
addEventListener('focus', ververs);
addEventListener('online', ververs);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { ververs(); kijkVersie(); } });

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
  await Promise.all(['./', 'index.html', 'app.js', 'beweging.js', 'bediening.js', 'patronen.js', 'boekentas.js', 'keuzelijst.js', 'extra.js', 'meldingen.js', 'examen.js', 'vakantie.js', 'groepen.js', 'sw.js', 'data.js', 'vaknaam.js', 'reken.js', 'config.js', 'stijl.css', 'supabase.js'].map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
  location.reload();
};
setInterval(() => { if (!document.hidden) kijkVersie(); }, 60000);
kijkVersie();

// ---------- aanmelden ----------
function vertaal(t) {
  if (/rate limit/i.test(t)) return 'Er zijn te veel aanmeldmails verstuurd. Wacht een uur, of meld je aan met je wachtwoord.';
  if (/invalid login/i.test(t)) return 'E-mailadres of wachtwoord klopt niet.';
  if (/security purposes|only request this after/i.test(t)) return 'Wacht een minuut en probeer opnieuw.';
  if (/banned/i.test(t)) return 'Dit account is geblokkeerd.';
  if (/different from the old/i.test(t)) return 'Kies een ander wachtwoord dan je vorige.';
  if (/failed to fetch|network|load failed/i.test(t)) return 'Geen verbinding. Controleer je internet.';
  return t;
}
let loginStap = 0, wachtOpWw = false, viaWachtwoord = false;
function loginGeldig() { return loginStap === 0 || (loginStap === 1 ? $('email').checkValidity() && !!$('email').value.trim() : loginStap === 3 ? /^\d{6,10}$/.test($('code').value.trim()) : loginStap === 4 ? $('nieuwww').value.length >= 8 && $('nieuwww').value === $('herhaalww').value : !!$('wachtwoord').value); }
function toonLoginStap(n, focus) {
  loginStap = n;
  document.querySelectorAll('.lstap').forEach(d => { const aan = +d.dataset.s === n; d.hidden = !aan; if (aan) { d.classList.remove('van-rechts'); void d.offsetWidth; d.classList.add('van-rechts'); } });
  $('lmerk').hidden = n === 0 || n === 4; 
  $('loginstatus').textContent = ''; loginKnop();
  if (focus && n) setTimeout(() => $(n === 1 ? 'email' : n === 3 ? 'code' : n === 4 ? 'nieuwww' : 'wachtwoord').focus(), 60);
}
$('lterug').onclick = () => toonLoginStap(loginStap === 3 ? 1 : loginStap - 1, true);
// Een grijze knop zegt zelf wat er nog ontbreekt.
function loginKnop() {
  const n = loginStap, k = $('lvolg'); k.disabled = !loginGeldig();
  k.textContent = !k.disabled ? (n === 0 ? 'Aanmelden' : n === 1 ? 'Verder' : n === 4 ? 'Account afmaken' : 'Meld aan')
    : n === 1 ? 'Vul je e-mailadres in' : n === 3 ? 'Vul de code uit je mail in' : n === 4 ? ($('nieuwww').value.length < 8 ? 'Kies minstens 8 tekens' : 'Herhaal hetzelfde wachtwoord') : 'Meld aan';
}
$('login').addEventListener('input', () => { loginKnop(); wwSterkte($('nieuwww').value, $('wwmeter')); });
// Sterkte van het gekozen wachtwoord: balk + wat nog ontbreekt.
function wwSterkte(w, m) {
  if (!m) return;
  const eis = [[w.length >= 8, '8 tekens'], [/[a-z]/.test(w) && /[A-Z]/.test(w), 'hoofd- en kleine letters'], [/\d/.test(w), 'een cijfer'], [w.length >= 12 || /[^A-Za-z0-9]/.test(w), '12 tekens of een symbool']];
  const n = eis.filter(e => e[0]).length;
  m.hidden = !w; m.dataset.n = n;
  m.querySelector('i').style.width = n * 25 + '%';
  m.querySelector('small').textContent = n === 4 ? 'Sterk wachtwoord' : n >= 2 && w.length >= 8 ? 'Goed genoeg. Nog nodig voor sterk: ' + eis.filter(e => !e[0]).map(e => e[1]).join(', ') : 'Nog nodig: ' + eis.filter(e => !e[0]).map(e => e[1]).join(', ');
}
$('login').noValidate = true;
$('login').onsubmit = e => { e.preventDefault(); return metSlot($('lvolg'), () => meldAan(e)).then(() => { if (/klopt niet|niet gelijk|niet gelukt|ongeldig|verlopen|fout/i.test($('loginstatus').textContent)) schud($('lvolg')); }); };
const meldAan = async e => {
  if (loginStap === 0) { toonLoginStap(1, true); return; }
  if (loginStap === 1) {
    if (!$('email').reportValidity()) return;
    // Nieuw e-mailadres: meteen een code sturen. Bestaand (of onzeker): wachtwoord vragen.
    $('lvolg').disabled = true; $('loginstatus').textContent = 'Even kijken…';
    const { data, error } = await db.rpc('email_bestaat', { p_email: $('email').value.trim() });
    if (!error && data === false) await stuurCode(); else toonLoginStap(2, true);
    loginKnop();
    return;
  }
  if (loginStap === 4) {
    if ($('nieuwww').value.length < 8) { $('loginstatus').textContent = 'Kies minstens 8 tekens.'; return; }
    if ($('nieuwww').value !== $('herhaalww').value) { $('loginstatus').textContent = 'De twee wachtwoorden zijn niet gelijk.'; return; }
    $('loginstatus').textContent = 'Bewaren…';
    let { error } = await db.auth.updateUser({ password: $('nieuwww').value, data: { wachtwoord: true } });
    if (error && /different from the old/i.test(error.message)) ({ error } = await db.auth.updateUser({ data: { wachtwoord: true } }));
    $('loginstatus').textContent = error ? 'Niet gelukt: ' + vertaal(error.message) : '';
    if (!error) { $('nieuwww').value = $('herhaalww').value = ''; }
    return;
  }
  if (loginStap === 3) {
    $('loginstatus').textContent = 'Controleren…';
    const { error } = await db.auth.verifyOtp({ email: $('email').value.trim(), token: $('code').value.trim(), type: 'email' });
    $('loginstatus').textContent = error ? (/expired|invalid/i.test(error.message) ? 'Die code klopt niet of is verlopen. Vraag een nieuwe aan.' : vertaal(error.message)) : '';
    if (!error) $('code').value = '';
    return;
  }
  if (!$('wachtwoord').value) { $('loginstatus').textContent = 'Vul je wachtwoord in, of vraag een code per e-mail.'; return; }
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
// Een account maak je overal aan met een code uit je e-mail; een wachtwoord is niet nodig.
$('nieuwhier').replaceChildren(el('b', '', 'Nieuw hier?'), el('span', '', 'Vul je e-mailadres in. Ben je nieuw, dan sturen we je een code en kies je daarna een wachtwoord.'));
async function stuurCode() {
  if (!$('email').reportValidity()) return;
  $('loginstatus').textContent = 'Versturen…';
  const { error } = await db.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true } });
  if (error) { $('loginstatus').textContent = vertaal(error.message); return; }
  toonLoginStap(3, true);
  $('codeinfo').textContent = `We stuurden een code naar ${$('email').value.trim()}. Vul die hier in.`;
}
$('wwaf').onclick = () => db.auth.signOut();
$('maillink').onclick = stuurCode; $('codeopnieuw').onclick = stuurCode;
if (new URLSearchParams(location.hash.slice(1)).get('error_description')) $('loginstatus').textContent = 'Deze aanmeldlink werkt niet meer. Vraag een nieuwe aan.';
let hadWachtwoord = false;
// Al aangemeld geweest op dit toestel: meteen het skelet tonen in plaats van een leeg scherm.
if (Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k))) { $('app').hidden = false; menu(); $('scherm').replaceChildren(skelet()); }
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const vorige = gebruiker?.id;
  gebruiker = sessie?.user || null;
  toonUpdate();
  // Een account heeft altijd een wachtwoord: eerst dat kiezen, dan pas de app.
  if (gebruiker && !BEKIJK && !viaWachtwoord && !heeftWachtwoord()) { wachtOpWw = true; $('aanmelden').hidden = false; $('app').hidden = true; if (loginStap !== 4) toonLoginStap(4, true); return; }
  $('aanmelden').hidden = !!gebruiker;
  $('app').hidden = !gebruiker;
  if (!gebruiker) { viaWachtwoord = wachtOpWw = false; notis = []; volgPush(); $('bel').hidden = true; activiteit = []; notities = []; schakel = []; onderhoud = { aan: false, tekst: '' }; timerGeheugen = undefined; $('timerpil').hidden = $('onderhoud').hidden = true; meldingen = []; beheerder = false; scholen = null; geladen = false; $('instel').close(); rijen = []; inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' }; gekoppeld = null; laatstOpgehaald = null; $('venster').close(); return; }
  if (gebruiker.id === vorige && !wachtOpWw) { if (hadWachtwoord !== heeftWachtwoord()) { hadWachtwoord = heeftWachtwoord(); teken(); } return; }
  hadWachtwoord = heeftWachtwoord(); wachtOpWw = false;
  if (loginStap === 4) toonLoginStap(0);
  teken(); await ververs();
  if (BEKIJK) return;
  await volgPush(); volgStartMelding();
  window.postMessage({ gradus: 'ping' }, location.origin); await naStart();
  beheerder = (await db.rpc('is_beheerder')).data === true;
  if (beheerder && scherm === 'profiel') teken();
}, 0));

// ---------- op het beginscherm zetten (enkel in de browser van een gsm of tablet) ----------
// null als dit geen gsm-browser is (of Gradus al als app openstaat).
function installStappen() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  if ((!ios && !android) || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return null;
  return android
    ? ['Tik rechtsboven op ⋮ (het menu van je browser).', 'Kies "App installeren" of "Toevoegen aan startscherm".', 'Open Gradus via het nieuwe icoon.']
    : [...(/CriOS|FxiOS|EdgiOS/.test(ua) ? ['Open deze pagina eerst in Safari.'] : []), 'Tik op de deelknop (vierkant met een pijl omhoog). Zie je die niet, tik dan eerst op ⋯.', 'Scrol naar beneden en kies "Zet op beginscherm".', 'Tik op "Voeg toe" en open Gradus via het nieuwe icoon.'];
}
function vraagInstallatie() {
  const stappen = installStappen();
  if (!stappen || BEKIJK) return;
  const d = $('installeer');
  d.replaceChildren(el('div', 'merk', Object.assign(el('img'), { src: 'icoon180.png', alt: '', width: 48, height: 48 }), el('h3', '', 'Zet Gradus op je beginscherm')),
    el('p', '', 'Dan opent het als een echte app, op volledig scherm.'), el('ol', '', ...stappen.map(t => el('li', '', t))),
    el('p', 'mut', 'Meld je in de app aan met je e-mailadres en een code die we mailen, of met je wachtwoord.'),
    knop('knop stil', () => d.close(), 'Toch verder in de browser'));
  d.onclose = () => { if (gebruiker) naStart(); };
  toonDialoog(d);
}
vraagInstallatie();

// Focusrand alleen bij toetsenbordgebruik: na een klik (en het sluiten van een venster) geen kader.
document.addEventListener('pointerdown', () => document.documentElement.classList.add('muis'), true);
document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.classList.remove('muis'); }, true);

// ---------- bewegende achtergrond (canvas; los van CSS-animaties zodat 'minder beweging' hem niet stilzet) ----------
// Een canvas in de pagina zelf en een in het eerste-keer-scherm (een <dialog> ligt boven de pagina en zou de achtergrond bedekken).
(function () {
  const B = [ // kleur, grootte, snelheid (rad/s), fase, baanbreedte, dekking
    { c: [128, 108, 255], r: .78, v: .42, p: 0, ax: .45, ay: .36, a: .95 },
    { c: [60, 180, 255], r: .66, v: .52, p: 2, ax: .48, ay: .42, a: .75 },
    { c: [255, 100, 200], r: .6, v: .63, p: 4, ax: .44, ay: .44, a: .6 },
    { c: [120, 245, 210], r: .5, v: .47, p: 1, ax: .48, ay: .4, a: .4 },
    { c: [190, 170, 255], r: .55, v: .36, p: 5, ax: .4, ay: .3, a: .55 }
  ];
  let w = 0, h = 0;
  function maat() { w = Math.max(160, Math.round(innerWidth / 2)); h = Math.max(280, Math.round(innerHeight / 2)); }
  function licht() { const d = document.documentElement.dataset.thema; return d === 'licht' || (d !== 'donker' && matchMedia('(prefers-color-scheme:light)').matches); }
  // Positie, straal en dekking van de vijf vlekken op tijdstip t (zelfde voor WebGL en de 2D-terugval).
  function vlekken(t, mult, l) {
    return B.map((b, i) => ({
      x: .5 + b.ax * Math.sin(t * b.v + b.p) + .14 * Math.sin(t * b.v * 2.3 + i), y: .5 + b.ay * Math.cos(t * b.v * .83 + b.p * 1.3) + .12 * Math.cos(t * b.v * 1.9 + i),
      r: b.r * (1 + .25 * Math.sin(t * b.v * 1.4 + b.p)), a: mult * b.a * (l ? .28 : .4) * (.75 + .25 * Math.sin(t * b.v * 1.1 + i)), c: b.c
    }));
  }
  // WebGL: alles in één keer in kommagetallen uitgerekend met een beetje ruis, zodat er geen korrel of banden in de verlopen komen.
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;uniform vec2 res;uniform float lichtmodus;uniform vec4 v[5];uniform vec3 k[5];
    void main(){vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);float m=max(res.x,res.y);vec4 o=vec4(0.);
      for(int i=0;i<5;i++){float d=length(f-v[i].xy*res)/(m*v[i].z);float al=v[i].w*clamp(1.-d,0.,1.);vec4 s=vec4(k[i]*al,al);
        o=lichtmodus>.5?s+o*(1.-al):min(o+s,1.);}
      float ruis=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o.rgb=clamp(o.rgb+ruis/255.*max(o.a,.05),0.,1.);gl_FragColor=o;}`;
  function maakGl(cv) {
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return null;
    const sh = (typ, s) => { const o = gl.createShader(typ); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return { gl, res: gl.getUniformLocation(pr, 'res'), lm: gl.getUniformLocation(pr, 'lichtmodus'), v: gl.getUniformLocation(pr, 'v'), k: gl.getUniformLocation(pr, 'k') };
  }
  const glVan = new WeakMap();
  function teken(cv, t, l, mult = 1) {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    let g = glVan.get(cv);
    if (g === undefined) { try { g = cv.dataset.vorm === '2d' ? null : maakGl(cv); } catch (e) { g = null; } if (!g) cv.dataset.vorm = '2d'; glVan.set(cv, g); }
    const vl = vlekken(t, mult, l);
    if (g) {
      const gl = g.gl; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(g.res, w, h); gl.uniform1f(g.lm, l ? 1 : 0);
      gl.uniform4fv(g.v, vl.flatMap(b => [b.x, b.y, b.r, b.a])); gl.uniform3fv(g.k, vl.flatMap(b => b.c.map(x => x / 255)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return;
    }
    const cx = cv.getContext('2d'), m = Math.max(w, h);
    cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, w, h);
    cx.globalCompositeOperation = l ? 'source-over' : 'lighter';
    vl.forEach(b => {
      const x = w * b.x, y = h * b.y, r = m * b.r;
      const gr = cx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${b.c},${b.a})`); gr.addColorStop(1, `rgba(${b.c},0)`);
      cx.fillStyle = gr; cx.fillRect(0, 0, w, h);
    });
  }
  maat(); addEventListener('resize', maat);
  const t0 = performance.now(); let laatst = 0, vorige = 0, rust = 0, tijd = 0;
  const test = navigator.webdriver && !window.__sfeerLive; // geautomatiseerde tests: één stilstaand beeld, geen lus
  (function lus(nu) {
    if (!test) requestAnimationFrame(lus);
    if (document.hidden || nu - laatst < 38) return;
    if (rustig() && laatst && nu - laatst < 1000) return; // rustige modus: de achtergrond staat stil
    laatst = nu;
    const d = document.getElementById('instel');
    if (d && d.open && !d.querySelector(':scope>canvas.sfc')) { const c = document.createElement('canvas'); c.className = 'sfc'; d.prepend(c); }
    // In de echte app rustiger en zachter (minder afleiding); bij aanmelden en instellen levendig.
    const inApp = !$('app').hidden && !($('instel')?.open), doel = inApp ? 1 : 0;
    const dt = Math.min(.1, (nu - (vorige || nu)) / 1000); vorige = nu;
    rust += (doel - rust) * Math.min(1, dt * 2);
    if (!rustig()) tijd += dt * (1 - .72 * rust);
    document.querySelectorAll('canvas.sfc').forEach(cv => teken(cv, tijd, licht(), 1 - .45 * rust));
  })(t0);
})();

// Op een iPhone schuift het toetsenbord over de pagina: houd de vensters met de knop net boven het toetsenbord.
(function () {
  const vv = window.visualViewport; if (!vv) return;
  const zet = () => { const r = document.documentElement.style; r.setProperty('--vvh', Math.round(vv.height) + 'px'); r.setProperty('--vvt', Math.round(vv.offsetTop) + 'px'); };
  vv.addEventListener('resize', zet); vv.addEventListener('scroll', zet); zet();
})();

// Veeg een taak naar links om hem af te vinken (aanraakscherm). Boven de 88 px gaat hij af; anders veert hij terug.
(() => {
  let s = null, slik = false;
  const doel = e => e.target.closest?.('#scherm .ptaak, #scherm .kaart.taak');
  const reset = (k, snel) => { k.style.transition = snel ? 'none' : 'transform .3s var(--glad)'; k.style.transform = ''; k.style.removeProperty('--veeg'); k.classList.remove('klaarveeg'); setTimeout(() => { k.classList.remove('veegt'); k.style.transition = ''; }, snel ? 0 : 320); };
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const k = doel(e); if (!k || !k.querySelector('button.vink, input[type=checkbox]')) return;
    s = { k, x: e.clientX, y: e.clientY, dx: 0, aan: false };
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!s || e.pointerType !== 'touch') return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.aan) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (dx < -12 && -dx > Math.abs(dy) * 1.6) { s.aan = true; s.k.classList.add('veegt'); s.k.style.transition = 'none'; } else return;
    }
    s.dx = Math.max(dx, -150);
    // Voorbij de drempel wordt het wat stroever.
    const x = s.dx < -88 ? -88 + (s.dx + 88) * .35 : s.dx;
    s.k.style.transform = `translateX(${x}px)`; s.k.style.setProperty('--veeg', -x + 'px'); s.k.classList.toggle('klaarveeg', s.dx <= -88);
  }, { passive: true });
  const los = e => {
    if (!s || e.pointerType !== 'touch') return;
    const { k, dx, aan } = s; s = null;
    if (!aan) return;
    slik = true; setTimeout(() => slik = false, 400);
    if (e.type === 'pointerup' && dx <= -88) {
      const r = k.getBoundingClientRect();
      const af = k.classList.contains('af') || k.classList.contains('klaar');
      k.style.transition = 'transform .2s var(--glad), opacity .2s'; k.style.transform = 'translateX(-60%)'; k.style.opacity = '0';
      if (!af) deeltjes(r.right - 30, r.top + r.height / 2);
      setTimeout(() => { reset(k, true); k.style.opacity = '0'; (k.querySelector('button.vink') || k.querySelector('input[type=checkbox]')).click(); setTimeout(() => k.style.removeProperty('opacity'), 600); }, 200);
    } else reset(k);
  };
  document.addEventListener('pointerup', los); document.addEventListener('pointercancel', los);
  document.addEventListener('click', e => { if (slik) { e.preventDefault(); e.stopPropagation(); } }, true);
})();

// Thema wisselt zacht: kleuren vloeien over in plaats van te springen.
function zetThema(t) {
  const r = document.documentElement;
  if ((r.dataset.thema || '') === t) return;
  r.classList.add('themawissel'); r.dataset.thema = t;
  clearTimeout(zetThema.tijd); zetThema.tijd = setTimeout(() => r.classList.remove('themawissel'), 500);
}
// Magnetische knoppen met spotlight (enkel met muis).
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.addEventListener('pointermove', e => {
    const k = e.target.closest?.('.knop:not(.klein):not(:disabled)');
    if (k) {
      const r = k.getBoundingClientRect(), x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
      k.style.transform = `translate(${x * 6}px,${y * 5}px)`; k.classList.add('magneet');
      k.style.setProperty('--mx', e.clientX - r.left + 'px'); k.style.setProperty('--my', e.clientY - r.top + 'px');
    }
  }, { passive: true });
  document.addEventListener('pointerout', e => { const k = e.target.closest?.('.magneet'); if (k && !k.contains(e.relatedTarget)) { k.style.transform = ''; k.classList.remove('magneet'); } });
}

// ---------- reveal: intro, schermvullende slides en veegbare kaarten (naar de reveal van Quest) ----------
const trendTekst = v => v.trend > 0 ? 'Gaat omhoog' : v.trend < 0 ? 'Gaat omlaag' : 'Stabiel';
function revIntro(c, open, volg) {
  const klas = [inst.klas, schoolVan(inst.school)?.naam].filter(Boolean).join(', ');
  const regels = [klas || 'Jouw schooljaar', `${c.vakken.length} vakken`, `${c.punten.length} punten`, open ? `${open} taken open` : 'Alles afgewerkt', 'Dit is wat Gradus van je weet.'].filter(Boolean);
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
  lijst_.forEach(v => rij.append(el('article', 'revkaart', el('h3', '', v.naam), el('b', '', pct(v.totaal)), el('p', '', trendTekst(v)))));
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
  const volg = () => pager.scrollTo({ top: pager.clientHeight, behavior: 'smooth' });
  const secties = [
    revIntro(c, open, volg),
    tekstSlide(['Dit is je schooljaar tot nu toe.', 'Je overzicht', 'oranje', n ? `${n} punten in ${c.vakken.length} vakken` : 'Nog geen punten binnen']),
    sterk && tekstSlide([`${sterk.naam} is je sterkste vak.`, 'Sterkste vak', 'groen', pct(sterk.totaal)]),
    c.rang.length > 1 && revKaarten('Je sterktes', c.rang.slice(0, 3), 'groen'),
    zwak && tekstSlide([`Bij ${zwak.naam} valt de meeste winst te halen.`, 'Meeste winst', 'paars', pct(zwak.totaal)]),
    c.rang.length > 1 && revKaarten('Hier valt winst te halen', [...c.rang].slice(-3).reverse(), 'paars'),
    c.totaal !== null && tekstSlide([`Samen sta je op ${pct(c.totaal)}.`, 'Totaal', 'blauw', 'gemiddelde van al je vakken']),
    tekstSlide([open ? `Nog ${open} ${open === 1 ? 'taak' : 'taken'} te doen.` : 'Je hebt niets meer open staan.', 'Taken', 'oranje', open ? 'Vink ze af in je agenda' : 'Geniet ervan']),
  ].filter(Boolean);
  secties.forEach((s, i) => { s.dataset.i = i; pager.append(s); });
  const sluit = knop('revsluit', () => { o.classList.add('weg'); setTimeout(() => o.remove(), 350); document.removeEventListener('keydown', esc); }, '✕'); sluit.setAttribute('aria-label', 'Sluiten');
  const esc = e => { if (e.key === 'Escape') sluit.click(); }; document.addEventListener('keydown', esc);
  const dots = el('div', 'revdots', ...secties.map(() => el('i')));
  o.append(pager, sluit, dots);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { secties.forEach(s => s.classList.toggle('actief', s === e.target)); [...dots.children].forEach((d, i) => d.classList.toggle('aan', i === +e.target.dataset.i)); } }), { root: pager, threshold: .6 });
  document.body.append(o); secties.forEach(s => io.observe(s));
}
