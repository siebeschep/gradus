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
const VAKKLEUR = [[/accent/i, '#ade9fb'], [/stemwet|biotechno/i, '#56e09f'], [/geschied/i, '#ff9500'], [/godsd|zedenleer/i, '#da3309'], [/biolog/i, '#2b8315'], [/fysica/i, '#d726a5'], [/chemie/i, '#00b5e2'], [/btcsw/i, '#0f9f76'], [/wiskunde/i, '#2670ea'], [/nederlands/i, '#7b50e6'], [/engels/i, '#ee0000'], [/aardr/i, '#7a7a30'], [/kompas/i, '#e5007f'], [/lichamelijk|^lo\b/i, '#b06510'], [/frans/i, '#262626'], [/duits/i, '#b7791f']];
const kleurVan = n => VAKKLEUR.find(([r]) => r.test(n || ''))?.[1] || kleuren[[...(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % kleuren.length];
const licht = k => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(k.slice(i, i + 2), 16) / 255) ** 2.2); return 0.21 * r + 0.72 * g + 0.07 * b > 0.3; };
const kleur = (node, naam) => { const k = naam ? kleurVan(naam) : '#64748b'; node.style.setProperty('--vk', k); node.style.setProperty('--op', licht(k) ? '#14202e' : '#ffffff'); return node; };
const kort = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'numeric' }) : '';
const lang = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' });
const uur = s => new Date(s).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
const dag0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const leeg = t => el('div', 'leeg mut', t);
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const stip = naam => { const s = el('i', 'stip'); s.style.background = kleurVan(naam); return s; };

const smal = () => matchMedia('(max-width:820px)').matches;
const aanraak = () => matchMedia('(pointer:coarse)').matches;
let detail = false, lijstStand = 0; // op gsm: lijst of inhoud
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
  toonDialoog(d);
}
const pen = (soort, item) => { const k = knop('pen', e => { e.stopPropagation(); bewerk(soort, item); }, '✎'); k.setAttribute('aria-label', 'Aanpassen'); return k; };

// Op een gsm geeft een venster dat zelf een veld kiest meteen een keuzelijst of toetsenbord.
// Daarom gaat de aandacht daar eerst naar de titel.
function toonDialoog(d) {
  const titel = aanraak() && d.querySelector('h3');
  if (titel) { titel.tabIndex = -1; titel.autofocus = true; }
  d.showModal();
  if (titel) titel.focus({ preventScroll: true });
}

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
  if (!d.open) toonDialoog(d);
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

// ---------- agenda: rustig weekrooster (laptop) en één dag per scherm (gsm) ----------
const minuten = s => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes(); };
const klok = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const metDuur = e => !e.heleDag && e.tot && +dag0(e.tot) === +dag0(e.van) && minuten(e.tot) - minuten(e.van) >= 20;
const soortTaak = t => /toets|proef|examen/i.test(t.type || '') || t.afkorting === 'TO' ? 'Toets' : /meebreng/i.test(t.type || '') || t.afkorting === 'ME' ? 'Meebrengen' : t.pe === 'planned-to-dos' ? 'To-do' : 'Taak';

// Lessen die samen beginnen met hetzelfde vak vormen één tegel; taken horen bij de les waarin ze vallen.
function dagBlokken(items) {
  const per = new Map();
  for (const e of items.filter(e => e.soort !== 'taak' && metDuur(e))) { const k = `${minuten(e.van)}|${e.vak || e.id}`; per.set(k, [...(per.get(k) || []), e]); }
  const blokken = [...per.values()].map(g => ({ van: minuten(g[0].van), tot: Math.max(...g.map(e => minuten(e.tot))), les: g.find(e => e.naam) || g[0], alle: g, taken: [] }));
  for (const t of items.filter(e => e.soort === 'taak' && !e.heleDag)) {
    const m = minuten(t.van), nu = blokken.filter(b => b.les && m >= b.van - 5 && m < b.tot - 5);
    let blok = nu.find(b => b.les.vak === t.vak) || (t.vak ? null : nu[0]);
    if (!blok) blok = blokken.find(b => !b.les && Math.abs(b.van - m) < 10);
    if (!blok) blokken.push(blok = { van: m, tot: m, les: null, alle: [], taken: [] });
    blok.taken.push(t);
  }
  return blokken.sort((a, b) => a.van - b.van || (a.les?.vak || '').localeCompare(b.les?.vak || ''));
}
const dagenVan = start => {
  const alles = agenda();
  return [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(start); d.setDate(d.getDate() + i); return { d, i, items: alles.filter(e => opDag(e, d)) }; })
    .filter(x => x.i < 5 || x.items.some(e => +dag0(e.van) === +x.d)).map(x => ({ ...x, blokken: dagBlokken(x.items) }));
};
const losseItems = ({ items, blokken }) => { const geplaatst = new Set(blokken.flatMap(b => [...b.alle, ...b.taken])); return items.filter(e => !geplaatst.has(e) && !metDuur(e)); };
const chip = e => { const c = knop('dagchip' + (e.soort === 'taak' ? ' taakchip' : ''), () => bewerk('agenda', e), [e.vak, e.naam].filter(Boolean).join(' · ') || 'Activiteit'); c.title = c.textContent; return c; };
function taakRegel(t, metVak) {
  const zet = () => doe(() => bewaarItem('agenda', t.rij, t.rij.bron ? { klaar: !t.klaar } : { ...t.rij.eigen, klaar: !t.klaar }));
  const vink = knop('vink' + (t.klaar ? ' aan' : ''), zet, '✓'); vink.title = t.klaar ? 'Toch nog niet af' : 'Afvinken'; vink.setAttribute('aria-label', vink.title);
  const soort = soortTaak(t);
  return el('div', 'ptaak ' + soort.toLowerCase() + (t.klaar ? ' af' : ''), vink,
    knop('ptekst', () => bewerk('agenda', t), el('b', '', soort + (metVak && t.vak ? ' · ' + t.vak : '')), el('span', '', t.naam || t.type || soort)));
}
function tegel(b, { tijd, nu }) {
  const e = b.les;
  const k = el('div', 'pk' + (nu ? ' nu' : '') + (e ? '' : ' enkeltaak'));
  k.style.setProperty('--vk', kleurVan(e ? e.vak || e.naam : b.taken[0].vak));
  if (e) {
    const uniek = sleutel => [...new Set(b.alle.map(x => x[sleutel]).filter(Boolean))].join(', ');
    const waar = [uniek('lokaal'), uniek('leerkracht')].filter(Boolean).join(' · ');
    k.append(knop('pinfo', () => bewerk('agenda', e),
      tijd ? el('small', 'ptijd', `${uur(e.van)} – ${klok(b.tot)}`) : null,
      el('b', '', e.vak || e.naam || 'Activiteit'),
      e.vak && e.naam ? el('span', 'ponderwerp', e.naam) : null,
      waar ? el('small', '', waar) : null));
    if (nu) k.append(el('i', 'nupil', 'nu'));
  }
  k.append(...b.taken.map(t => taakRegel(t, !e)));
  return k;
}
const isNu = (d, b) => { const n = new Date(); return b.les && +d === +dag0(n) && minuten(n) >= b.van && minuten(n) < b.tot; };
function rooster(start) {
  const dagen = dagenVan(start);
  // Eén rij per lesmoment: zo blijft er geen lege ruimte voor pauzes of vrije uren.
  const momenten = [];
  for (const m of dagen.flatMap(x => x.blokken.map(b => b.van)).sort((a, b) => a - b)) if (!momenten.length || m - momenten.at(-1) >= 20) momenten.push(m);
  const raster = el('div', 'rooster');
  raster.style.gridTemplateColumns = `46px repeat(${dagen.length}, minmax(128px, 1fr))`;
  const zet = (node, kolom, rij) => { node.style.gridColumn = kolom; node.style.gridRow = rij; raster.append(node); };
  zet(el('div', 'hoek'), 1, 1);
  dagen.forEach((x, i) => zet(el('div', 'dagkop' + (+x.d === +dag0(new Date()) ? ' vandaag' : ''),
    el('div', 'dagnaam', x.d.toLocaleDateString('nl-BE', { weekday: 'long' }) + ' ', el('span', '', x.d.getDate())), ...losseItems(x).map(chip)), i + 2, 1));
  momenten.forEach((m, r) => {
    zet(el('div', 'moment', klok(m)), 1, r + 2);
    dagen.forEach((x, i) => {
      const hier = x.blokken.filter(b => momenten.findLastIndex(s => s <= b.van) === r);
      zet(el('div', 'vakje', ...hier.map(b => tegel(b, { tijd: Math.abs(b.van - m) >= 5 || b.tot - b.van > 60, nu: isNu(x.d, b) }))), i + 2, r + 2);
    });
  });
  if (!momenten.length) zet(leeg('Niets in deze week.'), '1 / -1', 2);
  const kader = el('div', 'rooster-kader', raster);
  kader.dataset.week = week;
  return el('div', 'agenda-vlak', kader);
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
  const keuze = el('div', 'dagkeuze', ...dagen.map(d => {
    const k = knop((d === x ? 'aan' : '') + (+d.d === +dag0(new Date()) ? ' vandaag' : ''), () => { schuif = Math.sign(d.i - dagNr); dagNr = d.i; teken(); },
      el('small', '', d.d.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', d.d.getDate()),
      el('i', d.items.some(e => e.soort === 'taak' && !e.klaar) ? 'stipje' : 'stipje geen'));
    k.setAttribute('aria-pressed', d === x); k.setAttribute('aria-label', lang(d.d));
    return k;
  }));
  const los = losseItems(x);
  const lijstje = el('div', 'daglijst' + (schuif ? (schuif > 0 ? ' van-rechts' : ' van-links') : ''),
    los.length ? el('div', 'losse', ...los.map(chip)) : null,
    ...x.blokken.map(b => el('div', 'dagrij', el('div', 'moment', el('b', '', klok(b.van)), b.les ? el('span', '', klok(b.tot)) : null), tegel(b, { tijd: false, nu: isNu(x.d, b) }))),
    !x.blokken.length && !los.length ? leeg('Geen lessen op deze dag.') : null);
  schuif = 0;
  let begin = null;
  const vlak = el('div', 'dagvlak', keuze, lijstje);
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
// De to-dolijst: vijf weken vanaf de getoonde week. Laptop: naast het rooster. Gsm: achter een knop.
let toonAf = false, toonTodo = false;
function takenLijst(start) {
  const eind = new Date(start); eind.setDate(eind.getDate() + 35);
  const alle = agenda().filter(e => e.soort === 'taak' && new Date(e.van) >= start && new Date(e.van) < eind);
  const dagen = new Map();
  for (const t of alle.filter(t => toonAf || !t.klaar)) dagen.set(+dag0(t.van), [...(dagen.get(+dag0(t.van)) || []), t]);
  const kortDatum = d => d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
  const af = alle.filter(t => t.klaar).length;
  return el('section', 'takenlijst',
    el('div', 'takenkop', el('div', '', el('h3', '', 'To-do'), el('small', 'mut', `${kortDatum(start)} – ${kortDatum(new Date(eind - 1))}`)),
      knop('knop stil klein', () => bewerk('agenda', null, { soort: 'taak' }), '+ Eigen to-do')),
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
function plannerKop() {
  const start = weekStart(), eind = new Date(start); eind.setDate(eind.getDate() + 4);
  const veld = el('input', 'weekdatum'); veld.type = 'date'; veld.ariaLabel = 'Ga naar datum';
  veld.value = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  veld.onchange = () => { if (!veld.value) return; dagNr = Math.min(4, (new Date(veld.value + 'T12:00').getDay() + 6) % 7); week = Math.round((maandagVan(veld.value + 'T12:00') - maandagVan(new Date())) / 6048e5); teken(); };
  const periodeTekst = `${start.toLocaleDateString('nl-BE', start.getMonth() === eind.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${eind.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  // Het onzichtbare datumveld ligt over de titel: een tik opent de kiezer van je toestel.
  veld.onclick = () => { try { veld.showPicker(); } catch (_) {} };
  const titel = el('b', 'weektitel', periodeTekst + ' ▾');
  const pijl = (t, stap, naam) => { const k = knop('', () => { week += stap; teken(); }, t); k.setAttribute('aria-label', naam); return k; };
  return [knop('omlijnd', () => { week = 0; dagNr = null; teken(); }, 'Vandaag'), el('div', 'pijlen', pijl('‹', -1, 'Vorige week'), pijl('›', 1, 'Volgende week')), el('span', 'kiezer', titel, veld), knop('knop rechtsuit', () => bewerk('agenda', null, { soort: 'taak' }), '+ Toevoegen')];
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
    const kies = v => () => { gekozenVak = v.naam; teken(); if (smal()) $('scherm').querySelector('.kolommen > div:last-child')?.scrollIntoView({ behavior: 'smooth' }); };
    const overzicht = weergave === 'tabel'
      ? el('div', 'kaart lijst', el('div', 'tr kop mut', ...['Vak', 'Punten', 'DW', 'PW', '%', 'Trend'].map((t, i) => el('span', i === 2 || i === 3 ? 'breed' : '', t))),
          ...c.vakken.map(v => knop('tr' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('b', 'naam', stip(v.naam), v.naam), el('span', '', v.punt), el('span', 'breed', pct(v.dw)), el('span', 'breed', pct(v.pw)), el('b', '', pct(v.totaal)), trendEl(v.trend))))
      : el('div', 'tegels', ...c.vakken.map(v => { const vul = el('div', 'vul'); vul.style.width = (v.totaal || 0) + '%'; vul.style.background = kleurVan(v.naam);
          return knop('kaart tegel' + (v.naam === gekozenVak ? ' gekozen' : ''), kies(v), el('div', 'rij', el('b', 'naam', v.naam), trendEl(v.trend)), el('div', 'groot', pct(v.totaal)), el('div', 'spoor', vul), el('div', 'mut', v.punt)); }));
    const v = c.vakken.find(x => x.naam === gekozenVak);
    if (!v) return [leeg('Nog geen punten.')];
    return [kpis(c, ['Toetsen', String(c.punten.length), c.vakken.length === 1 ? '1 vak' : `${c.vakken.length} vakken`]), el('div', 'kolommen', el('div', '', overzicht), el('div', '', kaart(`${v.naam} · ${pct(v.totaal)}`, ...opDatum(v.eigen).map(p => toetsRegel(p, false)))))];
  } },
  agenda: { titel: 'Agenda', acties: () => plannerKop(), teken() {
    const start = weekStart();
    if (smal()) return [gsmAgenda()];
    const vlak = rooster(start); vlak.classList.add('met-todo'); vlak.append(takenLijst(start));
    return [vlak];
  } },
  berichten: { titel: 'Berichten', acties: () => [zoekveld('Zoek in berichten'), knop('knop', () => bewerk('bericht', null, { van: 'Ik', datum: new Date().toISOString() }), '+ Notitie')], teken() {
    const q = zoek.toLowerCase();
    const l = lijst('bericht').filter(b => !q || `${b.van} ${b.onderwerp} ${b.tekst}`.toLowerCase().includes(q)).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    if (!l.some(b => b.id === gekozenBericht)) gekozenBericht = l[0]?.id || '';
    const b = l.find(x => x.id === gekozenBericht);
    return [el('div', 'twee' + (detail && b ? ' open' : ''), el('div', 'kaart lijst', ...(l.length ? l.map(x => { const rond = el('span', 'rond', (x.van || '?').trim()[0]?.toUpperCase() || '?'); rond.style.background = kleurVan(x.van);
      return knop('item' + (x.id === gekozenBericht ? ' gekozen' : '') + (x.ongelezen ? ' nieuw' : ''), () => { gekozenBericht = x.id; toonDetail(); }, rond, el('span', 'groei', el(x.ongelezen ? 'b' : 'span', 'knip', x.van || ''), el('span', 'knip mut', x.onderwerp || '(geen onderwerp)')), el('small', 'mut', kort(x.datum))); }) : [leeg('Geen berichten.')])),
      el('article', 'kaart', terugKnop('Berichten'), ...(b ? [el('div', 'rij', el('h3', 'naam', b.onderwerp || '(geen onderwerp)'), pen('bericht', b)), el('p', 'mut', `${b.van || ''} · ${kort(b.datum)}`), el('div', 'tekst', b.tekst || (b.ongelezen ? 'Nog ongelezen in Smartschool. Gradus opent het niet, zodat het ongelezen blijft.' : 'Geen tekst opgehaald.'))] : [leeg('Kies een bericht.')])))];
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
    return [el('div', 'twee' + (detail || q ? ' open' : ''), el('div', 'kaart lijst', ...vakken.map(x => knop('item' + (x.id === gekozenMap ? ' gekozen' : ''), () => { gekozenMap = x.id; pad = []; zoek = ''; toonDetail(); }, stip(x.naam), el('span', 'groei', el('b', 'naam', x.naam), el('small', 'mut', x.leerkracht || '')), el('small', 'mut', bestanden.filter(f => f.vak === x.id).length)))), el('div', 'kaart', q ? null : terugKnop('Vakken'), ...inhoud))];
  } },
  profiel: { titel: 'Profiel', teken: () => profiel() }
};
function toonDetail() { if (smal()) lijstStand = scrollY; detail = true; teken(); if (smal()) scrollTo(0, 0); }
const terugKnop = naam => knop('terug', () => { detail = false; teken(); scrollTo(0, lijstStand); }, '‹ ' + naam);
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
  if (!d.open) toonDialoog(d);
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
    kaart('Smartschool-extensie', el('p', '', extensie ? 'Extensie gevonden in deze browser.' : aanraak() ? 'De extensie werkt op je laptop in Chrome. Wat ze daar ophaalt, verschijnt hier vanzelf.' : 'Niet gevonden. Installeer of herlaad de extensie in Chrome op je laptop en herlaad deze pagina.'),
      el('div', 'knoppen', extensie && knop('knop', koppel, 'Koppel extensie'), extensie && knop('knop stil', haalNu, 'Nu ophalen'), knop('knop stil', () => toonUitleg(), 'Uitleg'))),
    kaart('Berekening van het totaal', keuze([['punten', 'Alle punten samengeteld'], ['gelijk', 'Elk vak even zwaar']], inst.methode, v => bewaarInst({ methode: v }), 'Totaal volgens'),
      el('label', '', verdelingTekst, bereik), onderdelen.length ? el('p', 'mut', 'Wat telt als proefwerk?') : null, ...onderdelen)),
    el('div', '',
      kaart('Account', el('p', '', gebruiker?.email || ''), keuze([['', 'Zoals toestel'], ['licht', 'Licht'], ['donker', 'Donker']], inst.thema, v => bewaarInst({ thema: v }), 'Thema'),
        el('div', 'knoppen', knop('knop stil', () => $('vernieuw').onclick(), 'App vernieuwen'), knop('knop stil', exporteer, 'Exporteer gegevens'), knop('knop stil', () => db.auth.signOut(), 'Afmelden'), knop('knop stil rood', async () => {
          if (!confirm('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.')) return;
          const { error } = await db.rpc('gradus_verwijder_account');
          if (error) return toast(error.message);
          await db.auth.signOut({ scope: 'local' });
        }, 'Verwijder account')), el('p', 'mut', 'Versie ' + VERSIE)),
      wachtwoordKaart(),
      kaart('Verwijderde items', ...(weg.length ? weg.slice(0, 50).map(r => { const w = waarde(r); return el('div', 'toets rij', el('span', 'naam', w.titel || w.onderwerp || w.naam || w.vak || 'Item'), knop('knop stil klein', () => doe(() => herstel(r)), 'Zet terug')); }) : [leeg('Niets verwijderd.')]))))];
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
    k.append(el('p', '', 'Meld je op je gsm aan met je e-mailadres en wachtwoord.'), knop('knop stil', e => { form.hidden = false; e.currentTarget.remove(); }, 'Wijzig wachtwoord'), form);
  } else k.append(el('p', '', 'Zonder wachtwoord kan je niet aanmelden in de app op je gsm. Stel het nu in, dat duurt een halve minuut.'), form);
  return k;
}
function naarWachtwoord() {
  scherm = 'profiel'; teken();
  const k = $('wachtwoordkaart');
  k.scrollIntoView({ behavior: 'smooth', block: 'center' });
  k.querySelector('input[name=nieuw]').focus({ preventScroll: true });
}
function wachtwoordFormulier() {
  const veld = (naam, tekst) => { const i = el('input'); Object.assign(i, { type: 'password', name: naam, autocomplete: 'new-password', minLength: 8, required: true, ariaLabel: tekst }); return i; };
  const een = veld('nieuw', 'Nieuw wachtwoord'), twee = veld('herhaal', 'Herhaal het wachtwoord'), status = el('p', 'mut');
  const mail = el('input'); Object.assign(mail, { type: 'email', autocomplete: 'username', value: gebruiker?.email || '', hidden: true });
  const form = el('form', 'wwform', mail, el('label', '', 'Nieuw wachtwoord (minstens 8 tekens)', een), el('label', '', 'Herhaal het wachtwoord', twee), el('button', 'knop', 'Wachtwoord instellen'), status);
  form.onsubmit = async e => {
    e.preventDefault();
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
  const tekst = JSON.stringify(rijen.filter(r => !r.verwijderd).map(r => ({ ...waarde(r), categorie: r.soort, rij: undefined })), null, 2);
  const bestand = new File([tekst], 'gradus.json', { type: 'application/json' });
  // Op gsm via het deelmenu: een download zou de app op je beginscherm vastzetten.
  if (aanraak() && navigator.canShare?.({ files: [bestand] })) return navigator.share({ files: [bestand] }).catch(() => {});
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
  if (!$('venster').open && !$('installeer').open) { tekenUitleg(); toonDialoog($('venster')); }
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
    const k = knop('', () => { scherm = n; zoek = ''; detail = false; teken(); scrollTo(0, 0); const s = $('scherm'); s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); }, svg, el('span', '', n === 'bestanden' ? 'Vakken' : n[0].toUpperCase() + n.slice(1)));
    if (n === scherm) k.setAttribute('aria-current', 'page');
    if (n === 'profiel' && (gekoppeld === false || !heeftWachtwoord())) { k.append(el('i', 'bolletje', '!')); k.setAttribute('aria-label', heeftWachtwoord() ? 'Profiel: koppel de extensie' : 'Profiel: stel een wachtwoord in'); }
    return k;
  }));
}
// Opnieuw tekenen op hetzelfde scherm mag de lijsten niet terug naar boven laten springen.
let getekend = '';
function tekenInhoud() {
  const stand = getekend === scherm ? [...$('scherm').querySelectorAll('.lijst')].map(l => l.scrollTop) : [];
  const taakStand = getekend === scherm ? $('scherm').querySelector('.takenlijst')?.scrollTop : 0;
  const oud = getekend === scherm && $('scherm').querySelector('.rooster-kader');
  const links = oud && oud.dataset.week === String(week) ? oud.scrollLeft : null;
  const getypt = getekend === scherm && $('wachtwoordkaart');
  $('scherm').replaceChildren(...SCHERMEN[scherm].teken().filter(Boolean));
  if (getypt && [...getypt.querySelectorAll('input[type=password]')].some(i => i.value)) $('wachtwoordkaart').replaceWith(getypt);
  $('scherm').querySelectorAll('.lijst').forEach((l, i) => { l.scrollTop = stand[i] || 0; });
  if (taakStand && $('scherm').querySelector('.takenlijst')) $('scherm').querySelector('.takenlijst').scrollTop = taakStand;
  if (links !== null) requestAnimationFrame(() => { const k = $('scherm').querySelector('.rooster-kader'); if (k) k.scrollLeft = links; });
  if (getekend !== scherm) speelBinnen();
  getekend = scherm;
}
let binnenTijd;
function speelBinnen() {
  const s = $('scherm');
  clearTimeout(binnenTijd);
  s.classList.remove('binnen'); void s.offsetWidth; // opnieuw starten
  s.querySelectorAll('.kaart,.les,.taak,.tegel,.agenda-vlak').forEach((e, i) => e.style.setProperty('--i', Math.min(i, 10)));
  s.classList.add('binnen');
  binnenTijd = setTimeout(() => s.classList.remove('binnen'), 1100);
  [...document.querySelectorAll('nav button[aria-current]')].forEach(k => k.classList.add('pop'));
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
function teken() {
  document.documentElement.dataset.thema = inst.thema || '';
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = inst.thema === 'donker' ? '#0a0b14' : inst.thema === 'licht' ? '#dde0f0' : m.media.includes('dark') ? '#0a0b14' : '#dde0f0');
  menu();
  $('titel').textContent = SCHERMEN[scherm].titel;
  $('acties').replaceChildren(...(SCHERMEN[scherm].acties?.() || []));
  const n = rijen.filter(verschilt).length;
  $('wwmelding').hidden = !gebruiker || heeftWachtwoord() || scherm === 'profiel';
  $('verschillen').hidden = !n;
  $('verschillen').textContent = `${n} verschil${n > 1 ? 'len' : ''} met Smartschool. Kies wat je wil houden →`;
  tekenInhoud();
}
$('verschillen').onclick = toonVerschillen;
$('wwmelding').onclick = naarWachtwoord;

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
// Gegevens verschijnen vanzelf: om de paar tellen een kleine vraag of er iets veranderd is.
let gezienStand = null, tekenNodig = false, kijkt = false;
async function peil() {
  const [a, b, c] = await Promise.all([
    db.from('items').select('bijgewerkt', { count: 'exact' }).order('bijgewerkt', { ascending: false }).limit(1),
    db.from('instellingen').select('data').maybeSingle(),
    db.from('koppelingen').select('laatst').maybeSingle()]);
  return a.error || b.error || c.error ? null : vast([a.count, a.data?.[0]?.bijgewerkt, b.data?.data, !!c.data]);
}
// Niet hertekenen onder je vingers: wacht tot het venster dicht is en je niet typt.
const magTekenen = () => (!$('venster').open || $('venster').dataset.ophalen) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
async function ververs() {
  if (!gebruiker) return;
  try {
    const stand = await peil().catch(() => null);
    await laad(); await leesKoppeling();
    gezienStand = stand;
    tekenNodig = !magTekenen();
    if (!tekenNodig) teken();
  } catch (e) { toast('Kon niet laden: ' + e.message); }
}
async function kijk() {
  if (!gebruiker || document.hidden || kijkt || bezig) return;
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
async function kijkVersie() {
  try {
    const r = await fetch('versie.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    gevonden = (await r.json()).versie;
    $('update').hidden = !gevonden || gevonden === VERSIE || gevonden === genegeerd;
  } catch (_) {}
}
$('later').onclick = () => { genegeerd = gevonden; $('update').hidden = true; };
$('vernieuw').onclick = async () => {
  $('vernieuw').disabled = true; $('vernieuw').textContent = 'Bezig…';
  // Eerst alles vers ophalen, anders geeft de browser nog even de oude bestanden.
  await Promise.all(['./', 'index.html', 'app.js', 'data.js', 'reken.js', 'config.js', 'stijl.css', 'supabase.js'].map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
  location.reload();
};
setInterval(() => { if (!document.hidden) kijkVersie(); }, 60000);
kijkVersie();

// ---------- aanmelden ----------
function vertaal(t) {
  if (/rate limit/i.test(t)) return 'Er zijn te veel aanmeldmails verstuurd. Wacht een uur, of meld je aan met je wachtwoord.';
  if (/invalid login/i.test(t)) return 'E-mailadres of wachtwoord klopt niet.';
  if (/security purposes|only request this after/i.test(t)) return 'Wacht een minuut en probeer opnieuw.';
  if (/different from the old/i.test(t)) return 'Kies een ander wachtwoord dan je vorige.';
  if (/failed to fetch|network|load failed/i.test(t)) return 'Geen verbinding. Controleer je internet.';
  return t;
}
$('login').onsubmit = async e => {
  e.preventDefault();
  if (!$('wachtwoord').value) { $('loginstatus').textContent = 'Vul je wachtwoord in, of vraag een aanmeldlink.'; return; }
  $('loginstatus').textContent = 'Aanmelden…';
  const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('wachtwoord').value });
  $('loginstatus').textContent = error ? vertaal(error.message) : '';
  if (!error) {
    $('wachtwoord').value = '';
    if (!heeftWachtwoord()) db.auth.updateUser({ data: { wachtwoord: true } });
  }
};
$('maillink').onclick = async () => {
  if (!$('email').reportValidity()) return;
  $('loginstatus').textContent = 'Versturen…';
  const { error } = await db.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: location.origin + location.pathname } });
  $('loginstatus').textContent = error ? vertaal(error.message) : 'Verstuurd. Open de link in je e-mail op dit toestel.';
};
if (new URLSearchParams(location.hash.slice(1)).get('error_description')) $('loginstatus').textContent = 'Deze aanmeldlink werkt niet meer. Vraag een nieuwe aan.';
let hadWachtwoord = false;
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const vorige = gebruiker?.id;
  gebruiker = sessie?.user || null;
  $('aanmelden').hidden = !!gebruiker;
  $('app').hidden = !gebruiker;
  if (!gebruiker) { rijen = []; inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' }; gekoppeld = null; laatstOpgehaald = null; $('venster').close(); return; }
  if (gebruiker.id === vorige) { if (hadWachtwoord !== heeftWachtwoord()) { hadWachtwoord = heeftWachtwoord(); teken(); } return; }
  hadWachtwoord = heeftWachtwoord();
  teken(); await ververs(); window.postMessage({ gradus: 'ping' }, location.origin); if (!uitlegWeg()) await toonUitleg();
}, 0));

// ---------- op het beginscherm zetten (enkel in de browser van een gsm of tablet) ----------
function vraagInstallatie() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  if ((!ios && !android) || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  const d = $('installeer');
  const stappen = android
    ? ['Tik rechtsboven op ⋮ (het menu van je browser).', 'Kies "App installeren" of "Toevoegen aan startscherm".', 'Open Gradus via het nieuwe icoon.']
    : [...(/CriOS|FxiOS|EdgiOS/.test(ua) ? ['Open deze pagina eerst in Safari.'] : []), 'Tik op de deelknop (vierkant met een pijl omhoog). Zie je die niet, tik dan eerst op ⋯.', 'Scrol naar beneden en kies "Zet op beginscherm".', 'Tik op "Voeg toe" en open Gradus via het nieuwe icoon.'];
  d.replaceChildren(el('div', 'merk', Object.assign(el('img'), { src: 'icoon180.png', alt: '', width: 48, height: 48 }), el('h3', '', 'Zet Gradus op je beginscherm')),
    el('p', '', 'Dan opent het als een echte app, op volledig scherm.'), el('ol', '', ...stappen.map(t => el('li', '', t))),
    el('p', 'mut', 'Meld je in de app aan met je e-mailadres en wachtwoord. Een aanmeldlink uit je mail opent in de browser, niet in de app.'),
    knop('knop stil', () => { d.close(); if (gebruiker && !uitlegWeg()) toonUitleg(); }, 'Toch verder in de browser'));
  toonDialoog(d);
}
vraagInstallatie();
