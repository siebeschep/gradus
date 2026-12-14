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
const VAKKLEUR = [[/accent/i, '#38bdf8'], [/stemwet|biotechno/i, '#2fc985'], [/geschied/i, '#f59008'], [/godsd|zedenleer/i, '#da3309'], [/biolog/i, '#2b8a15'], [/fysica/i, '#d726a5'], [/chemie/i, '#00a8d4'], [/btcsw/i, '#0f9f76'], [/wiskunde/i, '#2670ea'], [/nederlands/i, '#7b50e6'], [/engels/i, '#ee0c0c'], [/aardr/i, '#85862f'], [/kompas/i, '#e5007f'], [/lichamelijk|^lo\b/i, '#b06510'], [/frans/i, '#6b7280'], [/duits/i, '#ca8a04']];
const kleurVan = n => VAKKLEUR.find(([r]) => r.test(n || ''))?.[1] || kleuren[[...(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % kleuren.length];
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
function meldFout(t) {
  const d = $('venster');
  if (!d.open) return toast(t); // een melding achter een open venster zie je niet
  d.querySelector('.fout-tekst')?.remove();
  d.append(el('p', 'fout-tekst rood', t));
}
const doe = async actie => { try { await actie(); teken(); } catch (e) { meldFout('Niet gelukt: ' + e.message); } };

// ---------- formulier voor alles ----------
const VELDEN = {
  punt: [['titel', 'Titel'], ['vak', 'Vak'], ['score', 'Punt (bv. 14/20)'], ['datum', 'Datum', 'date'], ['onderdeel', 'Onderdeel (bv. DW of PW)'], ['periode', 'Periode'], ['leerkracht', 'Leerkracht'], ['feedback', 'Feedback', 'area']],
  agenda: [['soort', 'Soort', [['les', 'Les'], ['taak', 'Taak of toets'], ['andere', 'Andere']]], ['vak', 'Vak'], ['naam', 'Onderwerp of omschrijving'], ['van', 'Begin', 'datetime-local'], ['tot', 'Einde', 'datetime-local'], ['lokaal', 'Lokaal'], ['leerkracht', 'Leerkracht'], ['klaar', 'Afgewerkt', 'checkbox']],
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
      if (soort === 'punt' && sleutel === 'score' && !r) Object.assign(i, { pattern: '\\s*\\d+([.,]\\d+)?\\s*/\\s*\\d+([.,]\\d+)?\\s*', title: 'Schrijf het punt als 14/20' });
      if (sleutel === 'titel' || (sleutel === 'onderwerp' && !r) || (soort === 'vak' && sleutel === 'naam') || (soort === 'bestand' && ['naam', 'url'].includes(sleutel)) || sleutel === 'van' && soort === 'agenda') i.required = true;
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
  let opslaan = false;
  form.onsubmit = e => {
    e.preventDefault();
    if (opslaan) return; // twee keer klikken maakt geen twee items
    const van = form.querySelector('input[type=datetime-local]'), tot = form.querySelectorAll('input[type=datetime-local]')[1];
    if (van?.value && tot?.value && tot.value < van.value) return meldFout('Het einde ligt voor het begin.');
    const velden = {};
    for (const [k, lees] of Object.entries(invoer)) { const v = lees(); if (v !== undefined) velden[k] = v; }
    opslaan = true;
    doe(async () => { await bewaarItem(soort, r, r && !r.bron ? { ...r.eigen, ...velden } : r ? velden : { ...start, ...velden }); sluit(); }).finally(() => opslaan = false);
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
  const tekst = v => /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : v === true ? 'ja' : v === false ? 'nee' : Array.isArray(v) ? v.join(' / ') : String(v ?? '–').slice(0, 300) || '–';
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
// Loopt een item over meerdere dagen (bv. een vakantie), dan hoort het bij elke dag.
const opDag = (e, d) => { const begin = dag0(e.van), eind = e.tot ? dag0(new Date(new Date(e.tot) - 1)) : begin; return d >= begin && d <= (eind > begin ? eind : begin); };
const takenOpen = () => agenda().filter(e => e.soort === 'taak' && dag0(e.van) >= dag0(new Date()));
function taakKaart(e) {
  const d = new Date(e.van), over = Math.round((dag0(d) - dag0(new Date())) / 864e5);
  const vink = el('input'); Object.assign(vink, { type: 'checkbox', checked: !!e.klaar, ariaLabel: 'Afgewerkt' });
  vink.onchange = () => doe(() => bewaarItem('agenda', e.rij, e.rij.bron ? { klaar: vink.checked } : { ...e.rij.eigen, klaar: vink.checked }));
  return el('div', 'kaart taak' + (e.klaar ? ' klaar' : ''), vink, el('div', 'groei', el('b', 'naam', [e.vak, e.naam].filter(Boolean).join(' · ') || 'Taak'), el('div', 'mut', lang(d))),
    el('span', 'label' + (over < 3 && !e.klaar ? ' dringend' : ''), over < 0 ? 'voorbij' : over === 0 ? 'vandaag' : over === 1 ? 'morgen' : `${over} dagen`), pen('agenda', e));
}
const lesBlok = e => { const b = el('div', 'les', el('div', 'rij', el('small', '', e.heleDag ? 'hele dag' : uur(e.van) + (e.tot ? ' – ' + uur(e.tot) : '')), pen('agenda', e)), el('b', 'naam', e.vak || e.naam || 'Activiteit'), el('small', '', [e.leerkracht, e.lokaal, e.vak && e.naam].filter(Boolean).join(' · '))); b.style.borderLeftColor = kleurVan(e.vak || e.naam); return b; };

// ---------- weekrooster zoals in Krijt ----------
const minuten = s => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes(); };
const klok = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const metDuur = e => !e.heleDag && e.tot && +dag0(e.tot) === +dag0(e.van) && minuten(e.tot) - minuten(e.van) >= 20;
// De lesuren volgen uit alle lessen: elk beginuur van een gewone les is een rij.
function lesuren(items) {
  // Smartschool noemt niet elke les een "les" (lege lesuren heten anders): alles met een vak telt mee.
  const bron = items.filter(e => e.soort !== 'taak' && e.vak && metDuur(e) && minuten(e.tot) - minuten(e.van) <= 70);
  const per = new Map();
  for (const e of bron.length ? bron : items.filter(metDuur)) {
    const b = minuten(e.van), t = per.get(b) || new Map();
    t.set(minuten(e.tot), (t.get(minuten(e.tot)) || 0) + 1);
    per.set(b, t);
  }
  const uren = [];
  // Vaakst voorkomende uren eerst, zodat een afwijkend proefwerkuur het rooster niet verschuift.
  const aantal = t => [...t.values()].reduce((a, b) => a + b, 0);
  for (const [b, t] of [...per].sort((x, y) => aantal(y[1]) - aantal(x[1]) || x[0] - y[0])) {
    const tot = [...t].sort((x, y) => y[1] - x[1])[0][0];
    if (uren.every(u => tot <= u.van + 10 || b >= u.tot - 10)) uren.push({ van: b, tot });
  }
  return uren.sort((a, b) => a.van - b.van);
}
const afkorting = t => t.afkorting || (/toets|proef|examen/i.test(t.type) ? 'TO' : /meebreng/i.test(t.type) ? 'ME' : 'TA');
// Een taak hoort bij de les van hetzelfde vak op dat moment.
const hoortBij = (t, l) => t.vak && t.vak === l.vak && minuten(t.van) >= minuten(l.van) - 5 && minuten(t.van) < minuten(l.tot) - 5;
function lesGroepen(items) {
  const lessen = items.filter(e => e.soort !== 'taak' && metDuur(e)), per = new Map();
  for (const e of lessen) { const k = `${minuten(e.van)}|${minuten(e.tot)}|${e.vak || e.id}`; per.set(k, [...(per.get(k) || []), e]); }
  // Staat er naast een ingevulde les een leeg lesuur van hetzelfde vak, dan telt enkel de ingevulde.
  const groepen = [...per.values()].map(g => ({ les: g.find(e => e.naam) || g[0], alle: g.some(e => e.naam) ? g.filter(e => e.naam) : g.slice(0, 1), taken: [] }));
  const los = [];
  for (const t of items.filter(e => e.soort === 'taak' && !e.heleDag)) {
    const g = groepen.find(g => hoortBij(t, g.les));
    if (g) g.taken.push(t); else if (metDuur(t)) los.push({ les: t, alle: [t], taken: [] });
  }
  return [...groepen, ...los].sort((a, b) => minuten(a.les.van) - minuten(b.les.van));
}
function lesKaart({ les: e, alle, taken }) {
  const lang = minuten(e.tot) - minuten(e.van) > 70, taak = e.soort === 'taak';
  const naam = e.vak || e.naam || 'Activiteit';
  const onderwerp = e.vak ? (alle.length > 1 ? `${alle.length} lessen` : e.naam) : '';
  const plaatsTekst = [(lang || taak) && `${uur(e.van)}–${uur(e.tot)}`, !onderwerp && e.leerkracht, e.lokaal].filter(Boolean).join(' · ');
  const k = knop('lesvak' + (taak ? ' toetsvak' : '') + (e.klaar ? ' klaar' : ''), () => bewerk('agenda', e), el('b', '', naam), onderwerp && el('span', 'onderwerp', onderwerp), plaatsTekst && el('small', '', plaatsTekst));
  k.title = [naam, ...alle.map(x => x.vak && x.naam), `${uur(e.van)}–${uur(e.tot)}`, e.leerkracht, e.lokaal].filter(Boolean).join('\n');
  const rij = el('div', 'lesrij', k, taken.length ? el('div', 'badges', ...taken.map(t => {
    const b = knop('badge' + (t.klaar ? ' af' : ''), () => bewerk('agenda', t), t.klaar ? '✓' : afkorting(t));
    b.title = t.naam || t.type || 'Taak'; b.setAttribute('aria-label', (t.klaar ? 'Afgewerkt: ' : 'Taak: ') + b.title);
    return b;
  })) : null);
  rij.style.setProperty('--vk', kleurVan(e.vak || e.naam));
  return rij;
}
function rooster(start) {
  const alles = agenda(), uren = lesuren(alles);
  const dagen = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(start); d.setDate(d.getDate() + i); return { d, items: alles.filter(e => opDag(e, d)) }; }).filter((x, i) => i < 5 || x.items.some(e => +dag0(e.van) === +x.d));
  const raster = el('div', 'rooster');
  const plaats = (node, kolom, rij, tot) => { node.style.gridColumn = kolom; node.style.gridRow = tot ? `${rij} / ${tot}` : rij; raster.append(node); return node; };
  const rijVan = [], sjabloon = ['auto'];
  plaats(el('div', 'hoek'), 1, 1);
  uren.forEach((u, i) => {
    const vorige = uren[i - 1];
    if (vorige && u.van - vorige.tot >= 10) {
      sjabloon.push('32px');
      plaats(el('div', 'pauze tijd', '☕ ' + klok(vorige.tot)), 1, sjabloon.length);
      dagen.forEach((_, k) => plaats(el('div', 'pauze'), k + 2, sjabloon.length));
    }
    sjabloon.push('minmax(70px, auto)');
    rijVan[i] = sjabloon.length;
    plaats(el('div', 'tijd', el('b', '', klok(u.van)), el('small', '', `${i + 1}e`)), 1, sjabloon.length);
    dagen.forEach((_, k) => plaats(el('div', 'vak-cel'), k + 2, sjabloon.length));
  });
  dagen.forEach(({ d, items }, k) => {
    const vandaag = +d === +dag0(new Date());
    const kop = el('div', 'dagkop' + (vandaag ? ' vandaag' : ''), el('small', '', d.toLocaleDateString('nl-BE', { weekday: 'short' }).slice(0, 2).toUpperCase()), el('b', '', d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })));
    const groepen = uren.length ? lesGroepen(items) : [];
    const geplaatst = new Set(groepen.flatMap(g => [...g.alle, ...g.taken]));
    for (const e of items.filter(e => !geplaatst.has(e) && !(uren.length && metDuur(e)))) {
      const chip = knop('dagchip' + (e.soort === 'taak' ? ' taakchip' : ''), () => bewerk('agenda', e), [!e.heleDag && uur(e.van), e.vak, e.naam].filter(Boolean).join(' · ') || 'Activiteit');
      chip.title = chip.textContent;
      kop.append(chip);
    }
    plaats(kop, k + 2, 1);
    // Wat overlapt, komt samen in één blok.
    const blokken = [];
    for (const g of groepen) {
      const van = minuten(g.les.van), tot = minuten(g.les.tot);
      let a = uren.findIndex(u => van < u.tot - 5);
      if (a < 0) a = uren.length - 1;
      let b = a;
      while (b + 1 < uren.length && uren[b + 1].van < tot - 5) b++;
      const vorig = blokken.at(-1);
      if (vorig && a <= vorig.b) { vorig.groepen.push(g); vorig.b = Math.max(vorig.b, b); } else blokken.push({ a, b, groepen: [g] });
    }
    for (const blok of blokken) plaats(el('div', 'blok', ...blok.groepen.map(lesKaart)), k + 2, rijVan[blok.a], rijVan[blok.b] + 1);
  });
  raster.style.gridTemplateRows = sjabloon.join(' ');
  raster.style.gridTemplateColumns = `64px repeat(${dagen.length}, minmax(132px, 1fr))`;
  const kader = el('div', 'rooster-kader', raster);
  kader.dataset.week = week;
  // Op een smal scherm meteen bij vandaag beginnen.
  requestAnimationFrame(() => { const kop = kader.querySelector('.dagkop.vandaag'); if (kop) kader.scrollLeft = kop.offsetLeft - 64; });
  return kader;
}
// De takenlijst naast het rooster: vijf weken vanaf de getoonde week.
function takenLijst(start) {
  const eind = new Date(start); eind.setDate(eind.getDate() + 35);
  const dagen = new Map();
  for (const t of agenda().filter(e => e.soort === 'taak' && new Date(e.van) >= start && new Date(e.van) < eind)) dagen.set(+dag0(t.van), [...(dagen.get(+dag0(t.van)) || []), t]);
  const tot = new Date(eind - 1);
  return el('aside', 'kaart takenlijst', el('div', 'rij', el('h3', '', 'Taken en toetsen'), el('small', 'mut', `${kort(start)} → ${kort(tot)}`)),
    ...(dagen.size ? [...dagen].flatMap(([d, taken]) => [el('h4', '', new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' })), ...taken.map(t => {
      const vink = el('input'); Object.assign(vink, { type: 'checkbox', checked: !!t.klaar, ariaLabel: 'Afgewerkt' });
      vink.onchange = () => doe(() => bewaarItem('agenda', t.rij, t.rij.bron ? { klaar: vink.checked } : { ...t.rij.eigen, klaar: vink.checked }));
      const merk = el('span', 'badge', afkorting(t)); merk.style.setProperty('--vk', kleurVan(t.vak || t.naam));
      return el('div', 'taakrij' + (t.klaar ? ' klaar' : ''), merk, knop('taaktekst', () => bewerk('agenda', t), el('span', 'naam', t.naam || t.type || 'Taak'), el('small', 'mut', [!t.heleDag && uur(t.van), t.vak].filter(Boolean).join(' · '))), vink);
    })]) : [leeg('Geen taken of toetsen in deze periode.')]));
}
const maandagVan = d => { const x = dag0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const weekStart = () => { const x = maandagVan(new Date()); x.setDate(x.getDate() + week * 7); return x; };
function weekKiezer() {
  const start = weekStart(), eind = new Date(start); eind.setDate(eind.getDate() + 4);
  const veld = el('input', 'weekdatum'); veld.type = 'date'; veld.ariaLabel = 'Ga naar datum';
  veld.value = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  veld.onchange = () => { if (!veld.value) return; week = Math.round((maandagVan(veld.value + 'T12:00') - maandagVan(new Date())) / 6048e5); teken(); };
  const zelfdeMaand = start.getMonth() === eind.getMonth();
  return [el('b', 'weektitel', `${start.toLocaleDateString('nl-BE', zelfdeMaand ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${eind.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })}`), veld];
}

const SCHERMEN = {
  vandaag: { titel: 'Vandaag', teken() {
    const c = cijfers(), nu = dag0(new Date());
    const lessen = agenda().filter(e => e.soort !== 'taak' && opDag(e, nu));
    const taken = takenOpen().filter(e => !e.klaar);
    const laatste = opDatum(c.punten).slice(0, 5);
    return [kpis(c, ['Te doen', String(taken.length), taken.length === 1 ? 'taak of toets' : 'taken en toetsen']), el('div', 'kolommen',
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
    return [kpis(c, ['Toetsen', String(c.punten.length), c.vakken.length === 1 ? '1 vak' : `${c.vakken.length} vakken`]), el('div', 'kolommen', el('div', '', overzicht), el('div', '', kaart(`${v.naam} · ${pct(v.totaal)}`, ...opDatum(v.eigen).map(p => toetsRegel(p, false)))))];
  } },
  agenda: { titel: 'Agenda', acties: () => [...weekKiezer(), knop('knop stil', () => { week--; teken(); }, '←'), knop('knop stil', () => { week = 0; teken(); }, 'Deze week'), knop('knop stil', () => { week++; teken(); }, '→'), knop('knop', () => bewerk('agenda', null, { soort: 'taak' }), '+ Toevoegen')], teken() {
    const start = weekStart();
    return [el('div', 'agenda-vlak', rooster(start), takenLijst(start))];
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
  bestanden: { titel: 'Vakken en bestanden', acties: () => [zoekveld('Zoek een bestand'), knop('knop stil', () => bewerk('vak', null), '+ Vak'), knop('knop', () => lijst('vak').length ? bewerk('bestand', null, { vak: gekozenMap, pad }) : toast('Maak eerst een vak aan.'), '+ Link')], teken() {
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
  const verdeling = () => `Per vak: dagelijks werk ${bereik.value}% · proefwerken ${100 - bereik.value}%`;
  const verdelingTekst = el('span', '', verdeling());
  bereik.oninput = () => verdelingTekst.textContent = verdeling();
  const onderdelen = [...new Set(lijst('punt').map(p => p.onderdeel || ''))].map(o => { const i = el('input'); Object.assign(i, { type: 'checkbox', checked: isPW(o) }); i.onchange = () => doe(() => bewaarInst({ pw: { ...inst.pw, [o]: i.checked } })); return el('label', 'keuze', i, ' ' + (o || 'zonder onderdeel')); });
  const weg = rijen.filter(r => r.verwijderd);
  return [gekoppeld === false && el('div', 'melding', el('div', '', 'Koppel de extensie om je gegevens uit Smartschool op te halen.'),
      extensie ? knop('knop stil', koppel, 'Koppel extensie') : el('small', '', 'Doe dit op je laptop in Chrome, met de Gradus-extensie aan.')),
    el('div', 'kolommen', el('div', '',
    kaart('Smartschool-extensie', el('p', '', extensie ? 'Extensie gevonden in deze browser.' : 'Niet gevonden. Installeer of herlaad de extensie in Chrome op je laptop en herlaad deze pagina.'),
      el('div', 'knoppen', extensie && knop('knop', koppel, 'Koppel extensie'), extensie && knop('knop stil', haalNu, 'Nu ophalen'), knop('knop stil', () => toonUitleg(), 'Uitleg'))),
    kaart('Berekening van het totaal', keuze([['punten', 'Alle punten samengeteld'], ['gelijk', 'Elk vak even zwaar']], inst.methode, v => bewaarInst({ methode: v }), 'Totaal volgens'),
      el('label', '', verdelingTekst, bereik), onderdelen.length ? el('p', 'mut', 'Wat telt als proefwerk?') : null, ...onderdelen)),
    el('div', '',
      kaart('Account', el('p', '', gebruiker?.email || ''), keuze([['', 'Zoals toestel'], ['licht', 'Licht'], ['donker', 'Donker']], inst.thema, v => bewaarInst({ thema: v }), 'Thema'),
        el('div', 'knoppen', knop('knop stil', exporteer, 'Exporteer gegevens'), knop('knop stil', () => db.auth.signOut(), 'Afmelden'), knop('knop stil rood', async () => {
          if (!confirm('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.')) return;
          const { error } = await db.rpc('gradus_verwijder_account');
          if (error) return toast(error.message);
          await db.auth.signOut({ scope: 'local' });
        }, 'Verwijder account'))),
      kaart('Verwijderde items', ...(weg.length ? weg.slice(0, 50).map(r => { const w = waarde(r); return el('div', 'toets rij', el('span', 'naam', w.titel || w.onderwerp || w.naam || w.vak || 'Item'), knop('knop stil klein', () => doe(() => herstel(r)), 'Zet terug')); }) : [leeg('Niets verwijderd.')]))))];
}
function exporteer() {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(rijen.filter(r => !r.verwijderd).map(r => ({ ...waarde(r), categorie: r.soort, rij: undefined })), null, 2)], { type: 'application/json' })); a.download = 'gradus.json'; a.click();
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
// Opnieuw tekenen op hetzelfde scherm mag de lijsten niet terug naar boven laten springen.
let getekend = '';
function tekenInhoud() {
  const stand = getekend === scherm ? [...$('scherm').querySelectorAll('.lijst')].map(l => l.scrollTop) : [];
  const taakStand = getekend === scherm && $('scherm').querySelector(`.rooster-kader[data-week="${week}"]`) ? $('scherm').querySelector('.takenlijst')?.scrollTop : 0;
  const oud = getekend === scherm && $('scherm').querySelector('.rooster-kader');
  const links = oud && oud.dataset.week === String(week) ? oud.scrollLeft : null;
  $('scherm').replaceChildren(...SCHERMEN[scherm].teken().filter(Boolean));
  $('scherm').querySelectorAll('.lijst').forEach((l, i) => { l.scrollTop = stand[i] || 0; });
  if (taakStand) $('scherm').querySelector('.takenlijst').scrollTop = taakStand;
  if (links !== null) requestAnimationFrame(() => { const k = $('scherm').querySelector('.rooster-kader'); if (k) k.scrollLeft = links; });
  getekend = scherm;
}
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
if (new URLSearchParams(location.hash.slice(1)).get('error_description')) $('loginstatus').textContent = 'Deze aanmeldlink werkt niet meer. Vraag een nieuwe aan.';
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const vorige = gebruiker?.id;
  gebruiker = sessie?.user || null;
  $('aanmelden').hidden = !!gebruiker;
  $('app').hidden = !gebruiker;
  if (!gebruiker) { rijen = []; inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' }; gekoppeld = null; laatstOpgehaald = null; $('venster').close(); return; }
  if (gebruiker.id !== vorige) { teken(); await ververs(); window.postMessage({ gradus: 'ping' }, location.origin); if (!uitlegWeg()) await toonUitleg(); }
}, 0));
