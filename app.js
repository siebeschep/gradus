const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const veilig = u => /^https:\/\//i.test(u || '');
function buiten(tekst, url, klas) { const a = el('a', klas, tekst); if (veilig(url)) Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer' }); return a; }
const pct = x => x === null || x === undefined ? '–' : Math.round(x) + '%';
const getal = x => String(Math.round(x * 10) / 10).replace('.', ',');
const kleuren = ['#6366f1', '#0891b2', '#16a34a', '#db2777', '#ea580c', '#ca8a04', '#9333ea', '#2563eb'];
const kleurVan = n => kleuren[[...(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % kleuren.length];
const kort = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'numeric' }) : '';
const lang = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' });
const uur = s => new Date(s).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
const dag0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const leeg = t => el('div', 'leeg mut', t);
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const stip = naam => { const s = el('i', 'stip'); s.style.background = kleurVan(naam); return s; };

let scherm = 'vandaag', week = 0, weergave = 'tabel', periode = '', gekozenVak = '', gekozenBericht = '', gekozenMap = '', pad = [], zoek = '';

// ---------- melding en fouten ----------
let toastTijd;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTijd); toastTijd = setTimeout(() => $('toast').hidden = true, 4000); }
const doe = async actie => { try { await actie(); teken(); } catch (e) { toast('Niet gelukt: ' + e.message); } };

// ---------- formulier voor alles ----------
const VELDEN = {
  punt: [['titel', 'Titel'], ['vak', 'Vak'], ['score', 'Punt (bv. 14/20)'], ['datum', 'Datum', 'date'], ['onderdeel', 'Onderdeel (bv. DW of PW)'], ['periode', 'Periode'], ['leerkracht', 'Leerkracht'], ['feedback', 'Feedback', 'area']],
  agenda: [['soort', 'Soort', [['les', 'Les'], ['taak', 'Taak of toets'], ['andere', 'Andere']]], ['vak', 'Vak'], ['naam', 'Omschrijving'], ['van', 'Begin', 'datetime-local'], ['tot', 'Einde', 'datetime-local'], ['lokaal', 'Lokaal'], ['klaar', 'Afgewerkt', 'checkbox']],
  bericht: [['onderwerp', 'Onderwerp'], ['van', 'Van'], ['datum', 'Datum', 'date'], ['tekst', 'Tekst', 'area'], ['ongelezen', 'Ongelezen', 'checkbox']],
  vak: [['naam', 'Naam'], ['leerkracht', 'Leerkracht']],
  bestand: [['naam', 'Naam'], ['vak', 'Vak', 'vak'], ['pad', 'Map (bv. Hoofdstuk 1 / Oefeningen)', 'pad'], ['url', 'Link (https://…)', 'url']]
};
const naarInvoer = (v, type) => type === 'pad' ? (v || []).join(' / ') : type === 'date' ? (v || '').slice(0, 10) : type === 'datetime-local' ? (v ? new Date(new Date(v) - new Date(v).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '') : v ?? '';
function bewerk(soort, item, start = {}) {
  const r = item?.rij, huidig = item || start, d = $('venster'), invoer = {};
  const form = el('form', '', el('h3', 'vtitel', r ? 'Aanpassen' : 'Nieuw'));
  form.firstChild.id = 'vtitel';
  for (const [sleutel, naam, type = 'text'] of VELDEN[soort]) {
    let i;
    if (Array.isArray(type) || type === 'vak') {
      i = el('select');
      for (const [w, t] of type === 'vak' ? lijst('vak').map(v => [v.id, v.naam]) : type) i.append(new Option(t, w));
      i.value = huidig[sleutel] ?? i.options[0]?.value ?? '';
    } else {
      i = el(type === 'area' ? 'textarea' : 'input');
      if (type === 'area') i.rows = 6; else i.type = type === 'pad' ? 'text' : type;
      if (type === 'checkbox') i.checked = !!huidig[sleutel]; else i.value = naarInvoer(huidig[sleutel], type);
      if (['titel', 'onderwerp'].includes(sleutel) || (soort === 'vak' && sleutel === 'naam') || (soort === 'bestand' && ['naam', 'url'].includes(sleutel)) || sleutel === 'van' && soort === 'agenda') i.required = true;
      if (sleutel === 'url') i.pattern = 'https://.*';
    }
    const beginwaarde = type === 'checkbox' ? i.checked : i.value;
    invoer[sleutel] = () => {
      const v = type === 'checkbox' ? i.checked : i.value.trim();
      if (r && (type === 'checkbox' ? i.checked : i.value) === beginwaarde) return undefined; // niet aangeraakt
      if (type === 'pad') return v ? v.split('/').map(x => x.trim()).filter(Boolean) : [];
      if (type === 'datetime-local') return v ? new Date(v).toISOString() : '';
      return v;
    };
    form.append(el('label', type === 'checkbox' ? 'keuze' : '', ...(type === 'checkbox' ? [i, ' ' + naam] : [naam, i])));
  }
  const sluit = () => d.close();
  form.append(el('div', 'knoppen',
    el('button', 'knop', 'Opslaan'),
    knop('knop stil', sluit, 'Annuleer'),
    r && knop('knop stil rood', () => { if (confirm('Dit item verwijderen?')) doe(async () => { await verwijderItem(r); sluit(); }); }, 'Verwijder'),
    r?.bron && r.eigen && knop('knop stil', () => doe(async () => { await neemSmartschool(r); sluit(); }), 'Terug naar Smartschool')));
  form.onsubmit = e => {
    e.preventDefault();
    const velden = {};
    for (const [k, lees] of Object.entries(invoer)) { const v = lees(); if (v !== undefined) velden[k] = v; }
    doe(async () => { await bewaarItem(soort, r, r && !r.bron ? { ...r.eigen, ...velden } : r ? velden : { ...start, ...velden }); sluit(); });
  };
  delete d.dataset.uitleg;
  delete d.dataset.ophalen;
  d.replaceChildren(form);
  d.showModal();
}
const pen = (soort, item) => { const k = knop('pen', e => { e.stopPropagation(); bewerk(soort, item); }, '✎'); k.setAttribute('aria-label', 'Aanpassen'); return k; };

// ---------- verschillen ----------
const NAMEN = Object.fromEntries(Object.values(VELDEN).flat().map(([k, n]) => [k, n]));
function toonVerschillen() {
  const d = $('venster'), open = rijen.filter(verschilt);
  if (!open.length) return d.close();
  delete d.dataset.uitleg;
  delete d.dataset.ophalen;
  const tekst = v => v === true ? 'ja' : v === false ? 'nee' : Array.isArray(v) ? v.join(' / ') : String(v ?? '–').slice(0, 300) || '–';
  d.replaceChildren(el('h3', '', `${open.length} verschil${open.length > 1 ? 'len' : ''} met Smartschool`), ...open.slice(0, 30).map(r => {
    const w = waarde(r);
    const regels = r.verwijderd ? [el('div', 'mut', 'Jij verwijderde dit, maar in Smartschool is het gewijzigd.')]
      : Object.keys(r.eigen).filter(k => !gelijk(r.bron[k], r.gezien[k])).map(k => el('div', 'verschil', el('b', '', NAMEN[k] || k), el('span', '', 'Jij: ' + tekst(r.eigen[k])), el('span', '', 'Smartschool: ' + tekst(r.bron[k]))));
    return el('div', 'toets', el('b', '', w.titel || w.onderwerp || w.naam || w.vak || 'Item'), ...regels, el('div', 'knoppen',
      knop('knop stil', () => doe(async () => { await houdMijn(r); toonVerschillen(); }), r.verwijderd ? 'Verwijderd laten' : 'Mijn versie houden'),
      knop('knop', () => doe(async () => { await neemSmartschool(r); toonVerschillen(); }), 'Smartschool nemen')));
  }), el('div', 'knoppen', knop('knop stil', () => d.close(), 'Later')));
  if (!d.open) d.showModal();
}

// ---------- punten ----------
const isPW = o => inst.pw[o] ?? isProefwerk(o || '');
const opDatum = l => [...l].sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
function behaald(l) { let s = 0, m = 0; for (const p of l) { const x = leesScore(p.score); if (x) { s += x.s; m += x.max; } } return m ? `${getal(s)}/${getal(m)}` : '–'; }
function trend(l) { const r = opDatum(l).map(p => leesScore(p.score)).filter(Boolean).map(x => x.s / x.max * 100); return r.length < 2 ? 0 : Math.round(r[0] - r.slice(1).reduce((a, b) => a + b, 0) / (r.length - 1)); }
const trendEl = t => el('span', t > 2 ? 'op' : t < -2 ? 'neer' : 'mut', t > 2 ? `▲ ${t}` : t < -2 ? `▼ ${-t}` : '=');
function cijfers() {
  const punten = lijst('punt').filter(p => !periode || p.periode === periode);
  const vakken = [...new Set(punten.map(p => p.vak || 'Zonder vak'))].sort((a, b) => a.localeCompare(b, 'nl')).map(naam => {
    const eigen = punten.filter(p => (p.vak || 'Zonder vak') === naam);
    return { naam, eigen, ...berekenVak(eigen.map(p => ({ ...p, onderdeel: p.onderdeel || '' })), inst.aandeel, isPW), punt: behaald(eigen), trend: trend(eigen) };
  });
  const met = vakken.filter(v => v.totaal !== null);
  const totaal = inst.methode === 'punten' ? percent(punten) : met.length ? met.reduce((a, v) => a + v.totaal, 0) / met.length : null;
  return { punten, vakken, totaal, rang: [...met].sort((a, b) => b.totaal - a.totaal) };
}
const toetsRegel = (p, metVak) => el('div', 'toets', el('div', 'rij', el('b', 'naam', p.titel || 'Toets'), el('span', 'rechts', el('b', '', p.score || '–'), pen('punt', p))),
  el('div', 'mut', [metVak && p.vak, kort(p.datum), p.onderdeel, p.leerkracht, p.klas?.length && 'klas: ' + p.klas.join(', ')].filter(Boolean).join(' · ')), p.feedback && el('div', '', p.feedback));
function kpis(c, extra) {
  return el('div', 'kpis', ...[['Totaal', pct(c.totaal), behaald(c.punten) + ' punten'], ['Sterkste vak', pct(c.rang[0]?.totaal), c.rang[0]?.naam || ''], ['Zwakste vak', pct(c.rang.at(-1)?.totaal), c.rang.at(-1)?.naam || ''], extra]
    .map(([a, b, d]) => el('div', 'kaart kpi', el('div', 'mut', a), el('b', '', b), el('div', 'mut', d))));
}

// ---------- schermen ----------
const agenda = () => lijst('agenda').filter(e => e.van).sort((a, b) => new Date(a.van) - new Date(b.van));
const takenOpen = () => agenda().filter(e => e.soort === 'taak' && dag0(e.van) >= dag0(new Date()));
function taakKaart(e) {
  const d = new Date(e.van), over = Math.round((dag0(d) - dag0(new Date())) / 864e5);
  const vink = el('input'); Object.assign(vink, { type: 'checkbox', checked: !!e.klaar, ariaLabel: 'Afgewerkt' });
  vink.onchange = () => doe(() => bewaarItem('agenda', e.rij, e.rij.bron ? { klaar: vink.checked } : { ...e.rij.eigen, klaar: vink.checked }));
  return el('div', 'kaart taak' + (e.klaar ? ' klaar' : ''), vink, el('div', 'groei', el('b', 'naam', [e.vak, e.naam].filter(Boolean).join(' · ') || 'Taak'), el('div', 'mut', lang(d))),
    el('span', 'label' + (over < 3 && !e.klaar ? ' dringend' : ''), over < 0 ? 'voorbij' : over === 0 ? 'vandaag' : over === 1 ? 'morgen' : `${over} dagen`), pen('agenda', e));
}
const lesBlok = e => { const b = el('div', 'les', el('div', 'rij', el('small', '', e.heleDag ? 'hele dag' : uur(e.van) + (e.tot ? ' – ' + uur(e.tot) : '')), pen('agenda', e)), el('b', 'naam', e.vak || e.naam || 'Activiteit'), el('small', '', [e.lokaal, e.vak && e.naam].filter(Boolean).join(' · '))); b.style.borderLeftColor = kleurVan(e.vak || e.naam); return b; };

const SCHERMEN = {
  vandaag: { titel: 'Vandaag', teken() {
    const c = cijfers(), nu = dag0(new Date());
    const lessen = agenda().filter(e => e.soort !== 'taak' && +dag0(e.van) === +nu);
    const taken = takenOpen().filter(e => !e.klaar);
    const laatste = opDatum(c.punten).slice(0, 5);
    return [kpis(c, ['Te doen', String(taken.length), 'taken en toetsen']), el('div', 'kolommen',
      el('div', '', kaart('Lessen vandaag', ...(lessen.length ? lessen.map(lesBlok) : [leeg('Geen lessen vandaag.')])), kaart('Binnenkort', ...(taken.length ? taken.slice(0, 5).map(taakKaart) : [leeg('Niets op de planning.')]))),
      el('div', '', kaart('Laatste punten', ...(laatste.length ? laatste.map(p => toetsRegel(p, true)) : [leeg('Nog geen punten. Koppel de extensie onder Profiel.')]))))];
  } },
  punten: { titel: 'Punten', acties() {
    const s = el('select'); s.ariaLabel = 'Periode';
    s.append(new Option('Heel het jaar', ''), ...[...new Set(lijst('punt').map(p => p.periode).filter(Boolean))].map(p => new Option(p, p)));
    s.value = periode; s.onchange = () => { periode = s.value; teken(); };
    return [s, el('div', 'seg', ...['tabel', 'tegels'].map(w => { const k = knop('', () => { weergave = w; teken(); }, w[0].toUpperCase() + w.slice(1)); k.setAttribute('aria-pressed', weergave === w); return k; })), knop('knop', () => bewerk('punt', null, { vak: gekozenVak, datum: new Date().toISOString().slice(0, 10) }), '+ Punt')];
  }, teken() {
    const c = cijfers();
    if (!c.vakken.some(v => v.naam === gekozenVak)) gekozenVak = c.vakken[0]?.naam || '';
    const kies = v => () => { gekozenVak = v.naam; teken(); };
    const overzicht = weergave === 'tabel'
      ? el('div', 'kaart lijst', el('div', 'tr kop mut', ...['Vak', 'Punten', 'DW', 'PW', '%', 'Trend'].map((t, i) => el('span', i === 2 || i === 3 ? 'breed' : '', t))),
          ...c.vakken.map(v => knop('tr' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('b', 'naam', stip(v.naam), v.naam), el('span', '', v.punt), el('span', 'breed', pct(v.dw)), el('span', 'breed', pct(v.pw)), el('b', '', pct(v.totaal)), trendEl(v.trend))))
      : el('div', 'tegels', ...c.vakken.map(v => { const vul = el('div', 'vul'); vul.style.width = (v.totaal || 0) + '%'; vul.style.background = kleurVan(v.naam);
          return knop('kaart tegel' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('div', 'rij', el('b', 'naam', v.naam), trendEl(v.trend)), el('div', 'groot', pct(v.totaal)), el('div', 'spoor', vul), el('div', 'mut', v.punt)); }));
    const v = c.vakken.find(x => x.naam === gekozenVak);
    if (!v) return [leeg('Nog geen punten.')];
    return [kpis(c, ['Toetsen', String(c.punten.length), `${c.vakken.length} vakken`]), el('div', 'kolommen', el('div', '', overzicht), el('div', '', kaart(`${v.naam} · ${pct(v.totaal)}`, ...opDatum(v.eigen).map(p => toetsRegel(p, false)))))];
  } },
  agenda: { titel: 'Agenda', acties: () => [knop('knop stil', () => { week--; teken(); }, '←'), knop('knop stil', () => { week = 0; teken(); }, 'Deze week'), knop('knop stil', () => { week++; teken(); }, '→'), knop('knop', () => bewerk('agenda', null, { soort: 'taak' }), '+ Toevoegen')], teken() {
    const start = dag0(new Date()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + week * 7);
    const items = agenda(), dagen = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const hier = items.filter(e => +dag0(e.van) === +d);
      if (i > 4 && !hier.length) continue;
      dagen.push(el('div', 'dag' + (+d === +dag0(new Date()) ? ' vandaag' : ''), el('h3', '', lang(d)), ...(hier.length ? hier.map(lesBlok) : [el('small', 'mut', 'Vrij')])));
    }
    const taken = takenOpen();
    return [el('p', 'mut', 'Week van ' + start.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' })), el('div', 'week', ...dagen), el('h3', 'kopje', 'Taken en toetsen'), el('div', 'taken', ...(taken.length ? taken.map(taakKaart) : [leeg('Niets op de planning.')]))];
  } },
  berichten: { titel: 'Berichten', acties: () => [zoekveld('Zoek in berichten'), knop('knop', () => bewerk('bericht', null, { van: 'Ik', datum: new Date().toISOString() }), '+ Notitie')], teken() {
    const q = zoek.toLowerCase();
    const l = lijst('bericht').filter(b => !q || `${b.van} ${b.onderwerp} ${b.tekst}`.toLowerCase().includes(q)).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    if (!l.some(b => b.id === gekozenBericht)) gekozenBericht = l[0]?.id || '';
    const b = l.find(x => x.id === gekozenBericht);
    return [el('div', 'twee', el('div', 'kaart lijst', ...(l.length ? l.map(x => { const rond = el('span', 'rond', (x.van || '?').trim()[0]?.toUpperCase() || '?'); rond.style.background = kleurVan(x.van);
      return knop('item' + (x.id === gekozenBericht ? ' gekozen' : '') + (x.ongelezen ? ' nieuw' : ''), () => { gekozenBericht = x.id; teken(); }, rond, el('span', 'groei', el(x.ongelezen ? 'b' : 'span', 'knip', x.van || ''), el('span', 'knip mut', x.onderwerp || '(geen onderwerp)')), el('small', 'mut', kort(x.datum))); }) : [leeg('Geen berichten.')])),
      el('article', 'kaart', ...(b ? [el('div', 'rij', el('h3', 'naam', b.onderwerp || '(geen onderwerp)'), pen('bericht', b)), el('p', 'mut', `${b.van || ''} · ${kort(b.datum)}`), el('div', 'tekst', b.tekst || (b.ongelezen ? 'Nog ongelezen in Smartschool. Gradus opent het niet, zodat het ongelezen blijft.' : 'Geen tekst opgehaald.'))] : [leeg('Kies een bericht.')])))];
  } },
  bestanden: { titel: 'Vakken en bestanden', acties: () => [zoekveld('Zoek een bestand'), knop('knop stil', () => bewerk('vak', null), '+ Vak'), knop('knop', () => bewerk('bestand', null, { vak: gekozenMap, pad }), '+ Link')], teken() {
    const vakken = lijst('vak').sort((a, b) => a.naam.localeCompare(b.naam, 'nl')), bestanden = lijst('bestand').sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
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
      inhoud = [el('div', 'kruimels', ...[v.naam, ...pad].map((n, i) => knop('', () => { pad = pad.slice(0, i); teken(); }, (i ? '› ' : '') + n)), pen('vak', v)),
        ...sub.map(p => knop('item', () => { pad = p; teken(); }, el('span', 'type t-map', '▸'), el('b', 'groei naam', p.at(-1)))),
        ...eigen.filter(f => gelijk(f.pad || [], pad)).map(f => rij(f))];
      if (inhoud.length === 1) inhoud.push(leeg('Deze map is leeg.'));
      if (veilig(v.url)) inhoud.push(buiten('Vak openen in Smartschool', v.url, 'knop stil'));
    } else inhoud = [leeg('Nog geen vakken.')];
    return [el('div', 'twee', el('div', 'kaart lijst', ...vakken.map(x => knop('item' + (x.id === gekozenMap ? ' gekozen' : ''), () => { gekozenMap = x.id; pad = []; zoek = ''; teken(); }, stip(x.naam), el('span', 'groei', el('b', 'naam', x.naam), el('small', 'mut', x.leerkracht || '')), el('small', 'mut', bestanden.filter(f => f.vak === x.id).length)))), el('div', 'kaart', ...inhoud))];
  } },
  profiel: { titel: 'Profiel', teken: () => profiel() }
};
function zoekveld(t) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: t, value: zoek, id: 'zoek', ariaLabel: t }); i.oninput = () => { zoek = i.value; tekenInhoud(); }; return i; }

// ---------- venster met voortgang ----------
let ophaalStart = 0, ophaalWacht;
function vensterOphalen(pct, titel, uitleg, ...knoppen) {
  const d = $('venster');
  delete d.dataset.uitleg;
  d.dataset.ophalen = '1';
  const vul = el('div', 'vul'); vul.style.width = pct + '%';
  const balk = el('div', 'spoor groot-spoor', vul);
  balk.setAttribute('role', 'progressbar'); balk.setAttribute('aria-valuenow', pct);
  d.replaceChildren(el('h3', '', titel), el('div', 'procent', pct + '%'), balk, el('p', 'mut', uitleg),
    el('div', 'knoppen', ...knoppen, knop('knop stil', () => d.close(), knoppen.length || pct === 100 ? 'Sluiten' : 'Op de achtergrond verder')));
  if (!d.open) d.showModal();
}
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
  else vensterOphalen(100, 'Alles opgehaald', 'Je gegevens staan in Gradus.');
}

// ---------- profiel en koppelen ----------
let extensie = false, gebruiker = null;
async function koppel() {
  const sleutel = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sleutel)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const { error } = await db.from('koppelingen').upsert({ user_id: gebruiker.id, hash });
  if (error) return toast('Koppelen mislukt: ' + error.message);
  begin();
  window.postMessage({ gradus: 'koppel', sleutel }, location.origin);
}
function profiel() {
  const keuze = (opties, nu, zet, naam) => { const s = el('select'); for (const [w, t] of opties) s.append(new Option(t, w)); s.value = nu; s.onchange = () => doe(() => zet(s.value)); return el('label', '', naam, s); };
  const bereik = el('input'); Object.assign(bereik, { type: 'range', min: 0, max: 100, step: 5, value: inst.aandeel });
  bereik.onchange = () => doe(() => bewaarInst({ aandeel: Number(bereik.value) }));
  const onderdelen = [...new Set(lijst('punt').map(p => p.onderdeel || ''))].map(o => { const i = el('input'); Object.assign(i, { type: 'checkbox', checked: isPW(o) }); i.onchange = () => doe(() => bewaarInst({ pw: { ...inst.pw, [o]: i.checked } })); return el('label', 'keuze', i, ' ' + (o || 'zonder onderdeel')); });
  const weg = rijen.filter(r => r.verwijderd);
  return [gekoppeld === false && el('div', 'melding', el('div', '', 'Koppel de extensie om je gegevens uit Smartschool op te halen.'),
      extensie ? knop('knop stil', koppel, 'Koppel extensie') : el('small', '', 'Doe dit op je laptop in Chrome, met de Gradus-extensie aan.')),
    el('div', 'kolommen', el('div', '',
    kaart('Smartschool-extensie', el('p', '', extensie ? 'Extensie gevonden in deze browser.' : 'Niet gevonden. Installeer of herlaad de extensie in Chrome op je laptop en herlaad deze pagina.'),
      el('div', 'knoppen', extensie && knop('knop', koppel, 'Koppel extensie'), extensie && knop('knop stil', haalNu, 'Nu ophalen'), knop('knop stil', () => toonUitleg(), 'Uitleg'))),
    kaart('Berekening van het totaal', keuze([['punten', 'Alle punten samengeteld'], ['gelijk', 'Elk vak even zwaar']], inst.methode, v => bewaarInst({ methode: v }), 'Totaal volgens'),
      el('label', '', `Per vak: dagelijks werk ${inst.aandeel}% · proefwerken ${100 - inst.aandeel}%`, bereik), onderdelen.length ? el('p', 'mut', 'Wat telt als proefwerk?') : null, ...onderdelen)),
    el('div', '',
      kaart('Account', el('p', '', gebruiker?.email || ''), keuze([['', 'Zoals toestel'], ['licht', 'Licht'], ['donker', 'Donker']], inst.thema, v => bewaarInst({ thema: v }), 'Thema'),
        el('div', 'knoppen', knop('knop stil', exporteer, 'Exporteer gegevens'), knop('knop stil', () => db.auth.signOut(), 'Afmelden'), knop('knop stil rood', async () => {
          if (!confirm('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.')) return;
          const { error } = await db.rpc('gradus_verwijder_account');
          if (error) return toast(error.message);
          await db.auth.signOut({ scope: 'local' });
        }, 'Verwijder account'))),
      kaart('Verwijderde items', ...(weg.length ? weg.slice(0, 50).map(r => { const w = waarde(r); return el('div', 'toets rij', el('span', 'naam', w.titel || w.onderwerp || w.naam || w.vak || 'Item'), knop('knop stil klein', () => doe(() => neemSmartschool(r)), 'Zet terug')); }) : [leeg('Niets verwijderd.')]))))];
}
function exporteer() {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(rijen.filter(r => !r.verwijderd).map(r => ({ soort: r.soort, ...waarde(r), rij: undefined })), null, 2)], { type: 'application/json' })); a.download = 'gradus.json'; a.click();
}

// ---------- uitleg bij het openen ----------
const WEG = 'gradus-uitleg-weg';
const uitlegWeg = () => { try { return localStorage.getItem(WEG) === '1'; } catch (_) { return false; } };
let laatstOpgehaald = null, gekoppeld = null; // null = nog niet gekend
async function leesKoppeling() {
  const { data, error } = await db.from('koppelingen').select('laatst').maybeSingle();
  if (error) return;
  gekoppeld = !!data; laatstOpgehaald = data?.laatst || null;
}
async function toonUitleg() {
  await leesKoppeling();
  if (!$('venster').open) { tekenUitleg(); $('venster').showModal(); }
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
const ICONEN = { vandaag: 'M12 3v2M12 19v2M3 12h2M19 12h2M12 8a4 4 0 100 8 4 4 0 000-8', punten: 'M4 20V10M10 20V4M16 20v-7M22 20H2', agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', berichten: 'M3 6h18v13H3zM3 7l9 7 9-7', bestanden: 'M3 6h6l2 2h10v11H3z', profiel: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-5 15-5 16 0' };
function menu() {
  document.querySelector('nav').replaceChildren(...Object.keys(ICONEN).map(n => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONEN[n]); svg.append(p);
    const k = knop('', () => { scherm = n; zoek = ''; teken(); const s = $('scherm'); s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); }, svg, el('span', '', n === 'bestanden' ? 'Vakken' : n[0].toUpperCase() + n.slice(1)));
    if (n === scherm) k.setAttribute('aria-current', 'page');
    if (n === 'profiel' && gekoppeld === false) { k.append(el('i', 'bolletje', '!')); k.setAttribute('aria-label', 'Profiel: koppel de extensie'); }
    return k;
  }));
}
function tekenInhoud() { $('scherm').replaceChildren(...SCHERMEN[scherm].teken().filter(Boolean)); }
function teken() {
  document.documentElement.dataset.thema = inst.thema || '';
  menu();
  $('titel').textContent = SCHERMEN[scherm].titel;
  $('acties').replaceChildren(...(SCHERMEN[scherm].acties?.() || []));
  const n = rijen.filter(verschilt).length;
  $('verschillen').hidden = !n;
  $('verschillen').textContent = `${n} verschil${n > 1 ? 'len' : ''} met Smartschool. Kies wat je wil houden →`;
  tekenInhoud();
}
$('verschillen').onclick = toonVerschillen;

// ---------- extensie ----------
let bezig = false;
function voortgang(v) {
  const s = $('sync'), actief = v.bezig && Date.now() - v.tijd < 30000, mis = !actief && v.fouten?.length;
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
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.gradus === 'extensie') { const nieuw = !extensie; extensie = true; if (e.data.voortgang) voortgang(e.data.voortgang); if (nieuw && gebruiker && scherm === 'profiel') teken(); if (nieuw && $('venster').open && $('venster').dataset.uitleg) tekenUitleg(); }
  if (e.data?.gradus === 'gekoppeld') { gekoppeld = true; teken(); }
  if (e.data?.gradus === 'gekoppeld') { toast('Gekoppeld.'); if ($('venster').dataset.uitleg) $('venster').close(); }
  if (e.data?.gradus === 'voortgang') voortgang(e.data.voortgang);
});
async function ververs() {
  if (!gebruiker) return;
  try { await laad(); await leesKoppeling(); if ((!$('venster').open || $('venster').dataset.ophalen) && document.activeElement?.tagName !== 'INPUT') teken(); }
  catch (e) { toast('Kon niet laden: ' + e.message); }
}
addEventListener('focus', ververs);

// ---------- aanmelden ----------
$('login').onsubmit = async e => {
  e.preventDefault();
  $('loginstatus').textContent = 'Versturen…';
  const { error } = await db.auth.signInWithOtp({ email: $('email').value, options: { emailRedirectTo: location.origin + location.pathname } });
  $('loginstatus').textContent = error ? 'Niet gelukt: ' + error.message : 'Verstuurd. Open de link in je e-mail op dit toestel.';
};
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const vorige = gebruiker?.id;
  gebruiker = sessie?.user || null;
  $('aanmelden').hidden = !!gebruiker;
  $('app').hidden = !gebruiker;
  if (!gebruiker) { rijen = []; gekoppeld = null; $('venster').close(); return; }
  if (gebruiker.id !== vorige) { teken(); await ververs(); window.postMessage({ gradus: 'ping' }, location.origin); if (!uitlegWeg()) await toonUitleg(); }
}, 0));
