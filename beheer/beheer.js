// Beheerapp: enkel voor wie in de tabel "beheerders" staat. De database weigert al de rest.
const db = supabase.createClient(GRADUS.url, GRADUS.sleutel);
const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const leeg = t => el('div', 'leeg mut', t);
const NIVEAUS = { secundair: 'Secundair', hogeschool: 'Hogeschool', universiteit: 'Universiteit' };
const datum = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' }) : 'nooit';

let info = { contact: '', ouder: '' }, gebruikers = [], scholen = [], scherm = 'overzicht', zoek = '', filter = '';
const schoolVan = id => scholen.find(s => s.id === id);
const opSchool = id => gebruikers.filter(g => g.school === id).length;

let toastTijd;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTijd); toastTijd = setTimeout(() => $('toast').hidden = true, 4000); }
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
async function laad() {
  const [g, s, i] = await Promise.all([db.rpc('beheer_gebruikers'), db.from('scholen').select('*').order('naam'), db.from('app_info').select('contact,ouder').maybeSingle()]);
  gebruikers = ok(g); scholen = ok(s); info = ok(i) || info;
}
const ververs = async () => { try { await laad(); teken(); } catch (e) { toast('Kon niet laden: ' + e.message); } };
// Voert iets uit, sluit het venster en laadt opnieuw; een fout blijft zichtbaar in het venster.
async function doe(actie, klaar) {
  try { await actie(); $('venster').close(); await laad(); teken(); if (klaar) toast(klaar); }
  catch (e) {
    const d = $('venster'); if (!d.open) return toast('Niet gelukt: ' + e.message);
    d.querySelector('.fout-tekst')?.remove(); d.append(el('p', 'fout-tekst rood', 'Niet gelukt: ' + e.message));
  }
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
  form.onsubmit = e => { e.preventDefault(); doe(() => opslaan(Object.fromEntries(Object.entries(invoer).map(([k, i]) => [k, i.value.trim()]))), 'Opgeslagen.'); };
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
    samen.onchange = () => { const naar = schoolVan(samen.value); if (naar && confirm(`"${s.naam}" samenvoegen met "${naar.naam}"? Leerlingen gaan mee en "${s.naam}" verdwijnt.`)) doe(async () => ok(await db.rpc('beheer_voeg_samen', { p_van: s.id, p_naar: naar.id })), 'Samengevoegd.'); else samen.value = ''; };
  }
  formulier(s ? 'School aanpassen' : 'Nieuwe school', [
    ['naam', 'Naam', s?.naam], ['afkorting', 'Afkorting', s?.afkorting], ['gemeente', 'Gemeente', s?.gemeente],
    ['niveau', 'Niveau', s?.niveau || 'secundair', Object.entries(NIVEAUS)], ['dw', 'Dagelijks werk in % (leeg = onbekend)', s?.dw, 'number'],
    ['status', 'Status', s?.status || 'goed', [['goed', 'Goedgekeurd: iedereen ziet ze'], ['wacht', 'Wacht: enkel de toevoeger ziet ze']]]
  ], async v => {
    const rij = { ...v, dw: getalOfNiets(v.dw) };
    ok(s ? await db.from('scholen').update(rij).eq('id', s.id) : await db.from('scholen').insert(rij));
  }, s && knop('knop stil rood', () => wisSchool(s), 'Verwijder'), samen);
}
function wisSchool(s) {
  const n = opSchool(s.id);
  if (confirm(`"${s.naam}" verwijderen?` + (n ? ` ${n} gebruiker(s) moeten dan opnieuw een school kiezen.` : ''))) doe(async () => {
    for (const g of gebruikers.filter(g => g.school === s.id)) ok(await db.rpc('beheer_pas_gebruiker', { p_id: g.id, p_velden: { school: '' } }));
    ok(await db.from('scholen').delete().eq('id', s.id));
  }, 'Verwijderd.');
}
function bewerkGebruiker(g) {
  formulier(g.naam || g.email, [
    ['naam', 'Voornaam', g.naam], ['niveau', 'Niveau', g.niveau || '', [['', 'Nog niet gekozen'], ...Object.entries(NIVEAUS)]],
    ['school', 'School', g.school || '', [['', 'Geen'], ...scholen.map(s => [s.id, `${s.naam} (${NIVEAUS[s.niveau].toLowerCase()})`])]],
    ['klas', 'Klas of opleiding', g.klas], ['jaar', 'Jaar (hoger onderwijs)', g.jaar], ['aandeel', 'Dagelijks werk in %', g.aandeel ?? 40, 'number']
  ], async v => ok(await db.rpc('beheer_pas_gebruiker', { p_id: g.id, p_velden: { ...v, aandeel: getalOfNiets(v.aandeel) ?? 40 } })),
  !g.beheerder && knop('knop stil', () => { if (g.geblokkeerd || confirm(`${g.email} blokkeren? Die kan dan niet meer aanmelden en de extensie wordt ontkoppeld.`)) doe(async () => ok(await db.rpc('beheer_blokkeer', { p_id: g.id, p_aan: !g.geblokkeerd })), g.geblokkeerd ? 'Gedeblokkeerd.' : 'Geblokkeerd.'); }, g.geblokkeerd ? 'Deblokkeer' : 'Blokkeer'),
  !g.beheerder && knop('knop stil rood', () => { if (confirm(`${g.email} en al zijn gegevens definitief verwijderen? Dit kan niet ongedaan gemaakt worden.`)) doe(async () => ok(await db.rpc('beheer_verwijder', { p_id: g.id })), 'Account verwijderd.'); }, 'Verwijder account'));
}

// ---------- schermen ----------
const balk = (naam, n, totaal) => { const i = el('i'); i.style.width = (totaal ? n / totaal * 100 : 0) + '%'; return el('div', 'balk', el('div', 'rij', el('span', '', naam), el('b', '', n)), el('div', 'spoor', i)); };
function zoekveld(tekst) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: tekst, value: zoek, ariaLabel: tekst }); i.oninput = () => { zoek = i.value; const plek = $('resultaat'); plek.replaceChildren(...SCHERMEN[scherm].lijst()); }; return i; }
function keuzeFilter(opties) { const s = el('select'); s.ariaLabel = 'Filter'; for (const [w, t] of opties) s.append(new Option(t, w)); s.value = filter; s.onchange = () => { filter = s.value; teken(); }; return s; }
const SCHERMEN = {
  overzicht: { titel: 'Overzicht', teken() {
    const sinds = dagen => Date.now() - dagen * 864e5, n = gebruikers.length, wacht = scholen.filter(s => s.status === 'wacht');
    const tel = [['Gebruikers', n, 'accounts'], ['Nieuw', gebruikers.filter(g => new Date(g.aangemaakt) > sinds(7)).length, 'laatste 7 dagen'],
      ['Actief', gebruikers.filter(g => g.actief && new Date(g.actief) > sinds(7)).length, 'laatste 7 dagen'], ['Gekoppeld', gebruikers.filter(g => g.gekoppeld).length, 'met Smartschool']];
    const perSchool = scholen.map(s => [s.naam, opSchool(s.id)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const zonder = gebruikers.filter(g => !schoolVan(g.school)).length;
    return [el('div', 'kpis', ...tel.map(([a, b, c]) => el('div', 'kaart kpi', el('div', 'mut', a), el('b', '', b), el('div', 'mut', c)))),
      wacht.length ? kaart(`${wacht.length} school${wacht.length > 1 ? 'en wachten' : ' wacht'} op goedkeuring`, knop('knop', () => { scherm = 'scholen'; filter = 'wacht'; teken(); }, 'Bekijk')) : null,
      kaart('Privacyverklaring', el('p', info.contact && info.ouder ? '' : 'rood', info.contact && info.ouder ? `Verantwoordelijke: Siebe Schepens en ${info.ouder}. Contact: ${info.contact}.` : 'Vul de naam van je ouder en een contactadres in voor je anderen uitnodigt.'),
        el('div', 'knoppen', knop('knop stil', () => formulier('Privacyverklaring', [['ouder', 'Naam van je ouder', info.ouder], ['contact', 'E-mailadres voor vragen (openbaar)', info.contact, 'email']], async v => ok(await db.from('app_info').update(v).eq('id', true))), 'Invullen'),
          Object.assign(el('a', 'knop stil', 'Bekijk'), { href: '../privacy.html', target: '_blank' }))),
      el('div', 'kolommen', kaart('Per school', ...perSchool.map(([a, b]) => balk(a, b, n)), zonder ? balk('Nog geen school', zonder, n) : null),
        kaart('Per niveau', ...Object.entries(NIVEAUS).map(([k, t]) => balk(t, gebruikers.filter(g => g.niveau === k).length, n))))];
  } },
  scholen: { titel: 'Scholen', acties: () => [knop('knop', () => bewerkSchool(), '+ School')], lijst() {
    const q = zoek.toLowerCase();
    const l = scholen.filter(s => (!filter || s.status === filter || s.niveau === filter) && `${s.naam} ${s.afkorting} ${s.gemeente}`.toLowerCase().includes(q))
      .sort((a, b) => (a.status === 'wacht' ? 0 : 1) - (b.status === 'wacht' ? 0 : 1) || a.naam.localeCompare(b.naam, 'nl'));
    return l.length ? l.map(s => {
      const wacht = s.status === 'wacht', wie = gebruikers.find(g => g.id === s.door);
      return el('div', 'regel', el('div', 'groei', el('b', '', s.naam, wacht ? el('span', 'label wacht', 'Wacht') : null),
        el('small', 'mut', [NIVEAUS[s.niveau], s.gemeente, s.dw !== null && `DW ${s.dw}% · PW ${100 - s.dw}%`, `${opSchool(s.id)} gebruiker(s)`, wacht && wie && 'door ' + wie.email].filter(Boolean).join(' · '))),
        el('div', 'knoppen', wacht ? knop('knop', () => doe(async () => ok(await db.from('scholen').update({ status: 'goed' }).eq('id', s.id)), 'Goedgekeurd.'), 'Keur goed') : null,
          wacht ? knop('knop stil rood', () => wisSchool(s), 'Weiger') : null, knop('knop stil', () => bewerkSchool(s), 'Aanpassen')));
    }) : [leeg('Geen scholen gevonden.')];
  }, teken() { return [el('div', 'filters', zoekveld('Zoek een school'), keuzeFilter([['', 'Alles'], ['wacht', 'Wacht op goedkeuring'], ...Object.entries(NIVEAUS)])), kaart('', el('div', '', ...this.lijst()))].map((e, i) => { if (i) e.lastChild.id = 'resultaat'; return e; }); } },
  gebruikers: { titel: 'Gebruikers', lijst() {
    const q = zoek.toLowerCase();
    const l = gebruikers.filter(g => (!filter || g.niveau === filter || (filter === 'geblokkeerd' && g.geblokkeerd)) && `${g.naam} ${g.email} ${g.klas} ${schoolVan(g.school)?.naam}`.toLowerCase().includes(q));
    return l.length ? l.map(g => el('div', 'regel', el('div', 'groei', el('b', '', g.naam || 'Zonder naam', g.beheerder ? el('span', 'label goed', 'Beheerder') : null, g.geblokkeerd ? el('span', 'label wacht', 'Geblokkeerd') : null),
      el('div', '', g.email), el('small', 'mut', [NIVEAUS[g.niveau], schoolVan(g.school)?.naam, g.klas, g.jaar].filter(Boolean).join(' · ') || 'Nog niet ingesteld'),
      el('div', 'mut', `Sinds ${datum(g.aangemaakt)} · actief ${datum(g.actief)} · ${g.gekoppeld ? 'gekoppeld' : 'niet gekoppeld'}`)),
      knop('knop stil', () => bewerkGebruiker(g), 'Aanpassen'))) : [leeg('Geen gebruikers gevonden.')];
  }, teken() { return [el('div', 'filters', zoekveld('Zoek op naam, e-mail, school of klas'), keuzeFilter([['', 'Iedereen'], ...Object.entries(NIVEAUS), ['geblokkeerd', 'Geblokkeerd']])), kaart('', el('div', '', ...this.lijst()))].map((e, i) => { if (i) e.lastChild.id = 'resultaat'; return e; }); } }
};
const ICONEN = { overzicht: 'M4 20V10M10 20V4M16 20v-7M22 20H2', scholen: 'M3 10l9-5 9 5-9 5zM7 12v5c3 2 7 2 10 0v-5', gebruikers: 'M9 4a4 4 0 100 8 4 4 0 000-8M2 21c1-5 13-5 14 0M16 5a3.5 3.5 0 010 7M18 16c2 1 3.5 2.5 4 5' };
function teken() {
  document.querySelector('nav').replaceChildren(...Object.keys(ICONEN).map(n => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONEN[n]); svg.append(p);
    const k = knop('', () => { scherm = n; zoek = ''; filter = ''; teken(); scrollTo(0, 0); }, svg, el('span', '', SCHERMEN[n].titel));
    if (n === scherm) k.setAttribute('aria-current', 'page');
    return k;
  }));
  $('titel').textContent = SCHERMEN[scherm].titel;
  $('acties').replaceChildren(...(SCHERMEN[scherm].acties?.() || []), knop('knop stil', ververs, 'Vernieuw'), knop('knop stil', () => db.auth.signOut(), 'Afmelden'));
  $('scherm').replaceChildren(...SCHERMEN[scherm].teken().filter(Boolean));
}

// ---------- aanmelden ----------
$('login').onsubmit = async e => {
  e.preventDefault();
  $('loginstatus').textContent = 'Aanmelden…';
  const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('wachtwoord').value });
  $('loginstatus').textContent = error ? 'E-mailadres of wachtwoord klopt niet.' : '';
};
let wie = null;
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const id = sessie?.user?.id || null;
  if (id && id === wie) return;
  wie = id;
  $('app').hidden = true; $('aanmelden').hidden = !!id;
  if (!id) { gebruikers = []; scholen = []; $('venster').close(); return; }
  if ((await db.rpc('is_beheerder')).data !== true) {
    $('aanmelden').hidden = false; $('loginstatus').textContent = 'Dit account heeft geen toegang tot de beheerapp.';
    return db.auth.signOut({ scope: 'local' });
  }
  $('app').hidden = false; teken(); await ververs();
}, 0));
addEventListener('focus', () => { if (!$('app').hidden && !$('venster').open && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) ververs(); });
