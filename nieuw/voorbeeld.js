// ?voorbeeld: rondkijken zonder account. Alles hieronder is verzonnen en leeft enkel in het geheugen van dit tabblad:
// er gaat niets naar de databank, er wordt niets bewaard en wat van een echt account op dit toestel staat, blijft onaangeroerd.
// Dit bestand wordt enkel geladen als het voorbeeld open is, voor al de rest.
function voorbeeldDb() {
  // ---------- afsluiten ----------
  const opslag = () => { const m = new Map(); return { getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, w) => void m.set(String(k), String(w)), removeItem: k => void m.delete(String(k)), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { value: opslag(), configurable: true });
  Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  localStorage.setItem('gradus-uitleg-weg', '1');
  const echteFetch = window.fetch.bind(window); window.fetch = (u, o) => new URL(u?.url || u, location.href).origin === location.origin || /^(blob|data):/.test(String(u?.url || u)) ? echteFetch(u, o) : Promise.reject(new TypeError('Failed to fetch'));
  window.postMessage = () => {}; // de extensie heeft hier niets te zoeken

  // ---------- verzonnen gegevens, altijd rond vandaag ----------
  const IK = 'vb-noor', MILAN = 'vb-milan', ELIF = 'vb-elif', WARD = 'vb-ward', KLAS = 'vb-klas', LABO = 'vb-labo', PRIVE = 'vb-prive', nu = new Date();
  const dagTekst = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const op = (dag, uur) => new Date(`${dag}T${uur}:00`).toISOString(), geleden = min => new Date(+nu - min * 6e4).toISOString(), vandaag = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate(), 12), maandag = plus(vandaag, -((vandaag.getDay() + 6) % 7));
  const UREN = [['08:25', '09:15'], ['09:15', '10:05'], ['10:20', '11:10'], ['11:10', '12:00'], ['13:00', '13:50'], ['13:50', '14:40'], ['14:55', '15:45']];
  const VAK = { Wiskunde: ['An Claes', 'B104', 74], Nederlands: ['Tom Maes', 'A012', 71], Frans: ['Eva Smets', 'A015', 52], Engels: ['Jan Wouters', 'A018', 81], Biologie: ['Lien Peeters', 'C201', 79], Chemie: ['Koen Jacobs', 'C204', 68], Fysica: ['Koen Jacobs', 'C205', 63], Geschiedenis: ['Sara Mertens', 'B110', 77], Aardrijkskunde: ['Pieter Goossens', 'B112', 73], Godsdienst: ['Mia Willems', 'A003', 84], 'Lichamelijke opvoeding': ['Bart Hermans', 'Sporthal', 86] };
  const WEEK = [['Wiskunde', 'Wiskunde', 'Nederlands', 'Biologie', 'Frans', 'Geschiedenis', ''], ['Chemie', 'Engels', 'Wiskunde', 'Nederlands', 'Fysica', 'Fysica', 'Godsdienst'], ['Frans', 'Aardrijkskunde', 'Biologie', 'Biologie', '', '', ''], ['Nederlands', 'Engels', 'Chemie', 'Chemie', 'Lichamelijke opvoeding', 'Lichamelijke opvoeding', ''], ['Wiskunde', 'Frans', 'Geschiedenis', 'Engels', 'Aardrijkskunde', 'Nederlands', '']];
  const PUNT = { Wiskunde: ['Machten en wortels', 'Goniometrie', 'Vergelijkingen', 'Herhalingstoets'], Nederlands: ['Argumenteren', 'Boekbespreking', 'Spelling'], Frans: ['Vocabulaire unité 2', 'Grammaire: passé composé', 'Spreekoefening'], Engels: ['Tenses', 'Reading test', 'Presentation'], Biologie: ['Immuunsysteem', 'Zintuigen', 'Labo ademhaling'], Chemie: ['Zuren en basen', 'Labo titratie'], Fysica: ['Krachten', 'Arbeid en energie', 'Labo hefboom'], Geschiedenis: ['Interbellum', 'Bronnenonderzoek'], Aardrijkskunde: ['Klimaat', 'Reliëf'], Godsdienst: ['Taak reflectie'], 'Lichamelijke opvoeding': ['Conditietest'] };
  const items = [], zet = (soort, id, bron, eigen = null) => items.push({ soort, id, bron, eigen, gezien: null, verwijderd: false, bijgewerkt: geleden(180), toegevoegd: geleden(3 * 1440) });
  const bronItem = (soort, vak, dag, u, rest) => ({ soort, vak, naam: '', van: op(dag, UREN[u][0]), tot: op(dag, UREN[u][1]), type: '', afkorting: '', lokaal: VAK[vak][1], leerkracht: VAK[vak][0], heleDag: false, klaar: false, ...rest });
  for (const [naam, [leerkracht]] of Object.entries(VAK)) zet('vak', 'vb-vak-' + naam, { naam, leerkracht, url: '', mappen: [] });
  for (let w = -4; w <= 10; w++) WEEK.forEach((l, d) => l.forEach((vak, u) => { if (vak) { const dag = dagTekst(plus(maandag, w * 7 + d)); zet('agenda', `vb-les-${dag}-${u}`, bronItem('les', vak, dag, u, { pe: 'planned-lessons' })); } }));
  // Punten sinds begin september, elke keer dezelfde.
  const start = Math.min(100, Math.max(24, Math.round((vandaag - new Date(vandaag.getMonth() >= 8 ? vandaag.getFullYear() : vandaag.getFullYear() - 1, 8, 5)) / 864e5))); let n = 0;
  for (const [vak, l] of Object.entries(PUNT)) l.forEach((titel, i) => { n++; const max = [10, 20, 20, 40][n % 4], pct = Math.max(20, Math.min(98, VAK[vak][2] + ((n * 37) % 25) - 12)); let d = plus(vandaag, -Math.round(2 + (start - 6) * ((n * 29) % 97) / 97)); while ([0, 6].includes(d.getDay())) d = plus(d, -1);
    zet('punt', 'vb-punt-' + n, { titel, vak, score: `${String(Math.round(max * pct / 50) / 2).replace('.', ',')}/${max}`, datum: op(dagTekst(d), '00:00'), onderdeel: i === 3 ? 'PW' : 'DW', periode: 'Dagelijks werk', leerkracht: VAK[vak][0], feedback: n % 6 === 0 ? 'Goed gewerkt. Schrijf je tussenstappen altijd op.' : '', klas: [] }); });
  // Eén punt kwam net binnen: zo zie je wat het doet.
  zet('punt', 'vb-punt-nieuw', { titel: 'Labo celdeling', vak: 'Biologie', score: '19/20', datum: op(dagTekst(plus(vandaag, -1)), '00:00'), onderdeel: 'DW', periode: 'Dagelijks werk', leerkracht: VAK.Biologie[0], feedback: '', klas: [] }); items.at(-1).toegevoegd = geleden(200);
  const taak = (i, vak, na, type, afkorting, naam, klaar) => { for (let k = 0; k < 14; k++) { const d = plus(vandaag, na + k), u = WEEK[d.getDay() - 1]?.indexOf(vak) ?? -1; if (u >= 0) return zet('agenda', 'vb-taak-' + i, bronItem('taak', vak, dagTekst(d), u, { naam, type, afkorting, pe: 'planned-assignments' }), klaar ? { klaar: true } : null); } };
  taak(1, 'Nederlands', 1, 'Taak', 'TA', 'Betoog over sociale media, eerste versie'); taak(2, 'Wiskunde', 1, 'Taak', 'TA', 'Oefeningen 4 tot 9'); taak(3, 'Biologie', 3, 'Toets', 'TO', 'Immuunsysteem'); taak(4, 'Frans', 5, 'Toets', 'TO', 'Vocabulaire unité 3'); taak(5, 'Lichamelijke opvoeding', 1, 'Meebrengen', 'ME', 'Zwemgerief');
  taak(6, 'Fysica', 7, 'Toets', 'TO', 'Arbeid en energie'); taak(7, 'Geschiedenis', 6, 'Taak', 'TA', 'Bronnenonderzoek'); taak(8, 'Engels', 1, 'Taak', 'TA', 'Reading: chapter 4', true); taak(9, 'Chemie', 9, 'Toets', 'TO', 'Zuren en basen');
  const bericht = (i, van, onderwerp, min, tekst, ongelezen) => zet('bericht', 'vb-bericht-' + i, { van, onderwerp, datum: geleden(min), tekst, ongelezen: !!ongelezen, bijlagen: [], bijlageAantal: 0 });
  bericht(1, 'Lien Peeters', 'Labo volgende week', 26 * 60, 'Dag allemaal\n\nBreng volgende week je labojas en je labobundel mee.\n\nMevrouw Peeters', true); bericht(2, 'An Claes', 'Extra oefeningen goniometrie', 3.2 * 1440, 'Dag 5A\n\nWie nog wil oefenen, vindt op pagina 48 een extra reeks. De oplossingen bespreken we in de les.\n\nMevrouw Claes');
  for (const [i, vak, naam, url] of [[1, 'Biologie', 'Afweer uitgelegd', 'https://nl.wikipedia.org/wiki/Immuunsysteem'], [2, 'Geschiedenis', 'Het interbellum', 'https://nl.wikipedia.org/wiki/Interbellum'], [3, 'Chemie', 'Periodiek systeem', 'https://nl.wikipedia.org/wiki/Periodiek_systeem']]) zet('bestand', 'eigen-vb-' + i, null, { naam, url, vak: 'vb-vak-' + vak, map: '' });
  // Leren voor de toets Biologie: één keer gedaan, twee keer gepland.
  const avond = (dagen, uur) => op(dagTekst(plus(vandaag, dagen)), uur), blokken = [['vb-b1', 'vb-taak-3', avond(-1, '17:00'), 45, true], ['vb-b2', 'vb-taak-3', avond(1, '16:30'), 45], ['vb-b3', 'vb-taak-4', avond(2, '17:30'), 30]].map(([id, t, van, min, af]) => ({ id, t, van, min, ...(af ? { af } : {}) }));
  const leden = (g, ...l) => l.map(([user_id, rol]) => ({ groep_id: g, user_id, rol: rol || 'lid', stil: false, sinds: geleden(60 * 1440), ontvangen_tot: 100, gelezen_tot: 100, gelezen_op: geleden(30) }));
  const chat = []; for (const [g, van, min, tekst] of [[KLAS, WARD, 2900, 'Weet iemand welke pagina’s we moeten kennen voor bio?'], [KLAS, ELIF, 2890, 'Hoofdstuk 3 en de samenvatting achteraan'], [KLAS, WARD, 2888, 'Top, merci!'], [LABO, IK, 1610, 'Ik maak de grafiek, wie schrijft het besluit?'], [LABO, ELIF, 1602, 'Ik doe het besluit'], [LABO, MILAN, 1590, 'Dan neem ik de inleiding'], [PRIVE, IK, 320, 'Gaan we samen leren voor bio?'], [PRIVE, MILAN, 312, 'Ja! Bij mij of in de bib?'], [KLAS, MILAN, 95, 'Vergeet je zwemgerief niet']]) chat.push({ id: chat.length + 1, groep_id: g, user_id: van, tekst, aangemaakt: geleden(min), verwijderd: false });
  const stem = [avond(3, '16:00'), avond(4, '13:30')], T = {
    items,
    instellingen: [{ user_id: IK, get data() { return inst_; } }], profielen: [[IK, 'Noor'], [MILAN, 'Milan'], [ELIF, 'Elif'], [WARD, 'Ward']].map(([user_id, naam]) => ({ user_id, naam })),
    koppelingen: [{ hash: 'voorbeeld', naam: 'Laptop', gemaakt: geleden(60 * 1440), laatst: geleden(12) }], schakelaars: [], app_info: [{ onderhoud: false, onderhoud_tekst: '' }], vaknamen: [], vakanties: [], semesters: [], examenperiodes: [], meldingen: [], klas_aanvragen: [], groep_geweerd: [], groep_bestanden: [], notitie_fotos: [], push_abonnementen: [], blokkades: [], rapportages: [],
    scholen: [{ id: 'vb-school', naam: 'Voorbeeldschool', afkorting: '', gemeente: 'Voorbeelddorp', niveau: 'secundair', dw: 40, status: 'goed' }],
    groepen: [{ id: KLAS, naam: '5A', soort: 'klas', code: 'VOOR-BEEL', eigenaar: ELIF, aangemaakt: geleden(60 * 1440), school: 'vb-school', klas: '5A' }, { id: LABO, naam: 'Labo biologie', soort: 'groepje', code: 'LABO-2345', eigenaar: IK, aangemaakt: geleden(20 * 1440), school: null, klas: null }, { id: PRIVE, naam: 'Privé', soort: 'prive', code: 'PRIV-2345', eigenaar: IK, aangemaakt: geleden(18 * 1440), school: null, klas: null }],
    groep_leden: [...leden(KLAS, [ELIF, 'eigenaar'], [IK], [MILAN], [WARD]), ...leden(LABO, [IK, 'eigenaar'], [ELIF], [MILAN]), ...leden(PRIVE, [IK, 'eigenaar'], [MILAN])], berichten: chat,
    groep_taken: [{ id: 'vb-t1', groep_id: LABO, titel: 'Grafiek maken', wie: IK, deadline: dagTekst(plus(vandaag, 4)), uur: null, klaar: false, door: IK, aangemaakt: geleden(1600) }, { id: 'vb-t2', groep_id: LABO, titel: 'Besluit schrijven', wie: ELIF, deadline: dagTekst(plus(vandaag, 5)), uur: null, klaar: false, door: ELIF, aangemaakt: geleden(1500) }],
    groep_voorstellen: [{ id: 'vb-v1', groep_id: LABO, titel: 'Samen afwerken', opties: stem, stemmen: { [ELIF]: [stem[0]], [MILAN]: [stem[0], stem[1]] }, gekozen: null, door: ELIF, aangemaakt: geleden(1400) }], groep_links: [], gedeelde_notities: [],
    notificaties: [{ id: 1, titel: 'Nieuw punt voor Biologie', tekst: 'Bekijk het bij Punten.', scherm: 'punten', soort: 'punt', aangemaakt: geleden(200), gelezen: false }],
    activiteit: [[1, 45, 'Biologie', 'vb-taak-3'], [2, 25, 'Frans', 'vb-taak-4'], [3, 40, 'Wiskunde', ''], [4, 25, 'Biologie', 'vb-taak-3']].map(([d, min, vak, item_id], i) => ({ id: 'vb-a' + i, user_id: IK, soort: 'focus', begon: avond(-d, '17:00'), dag: dagTekst(plus(vandaag, -d)), seconden: min * 60, vak, titel: '', item_id })),
    notities: [{ id: 'vb-n1', vak_id: 'vb-vak-Biologie', titel: 'Afweer in drie stappen', tekst: 'Eerst de huid en de slijmvliezen.\nDan de vreetcellen.\nDan de lymfocyten, die onthouden wie er al eens was.', bijgewerkt: geleden(1500) }]
  };
  const inst_ = { methode: 'punten', pw: {}, thema: '', naam: 'Noor', niveau: 'secundair', school: 'vb-school', klas: '5A', jaar: '', aandeel: 40, ingesteld: true, plannergezien: true, doelen: { vak: { Wiskunde: 75, Frans: 55 }, totaal: 72 }, leerblokken: blokken, chatgelezen: { [KLAS]: 3, [LABO]: 6, [PRIVE]: 8 } };

  // ---------- een kleine databank in het geheugen ----------
  const luisteraars = [], kopie = x => x === undefined ? null : JSON.parse(JSON.stringify(x)), later = w => Promise.resolve(w), NIET = 'Dit is een voorbeeld. Dat kan met je eigen account.', niet = { data: null, error: { message: NIET } };
  const START = { berichten: () => ({ id: Math.max(0, ...T.berichten.map(b => b.id)) + 1, aangemaakt: new Date().toISOString(), verwijderd: false }), items: () => ({ gezien: null, verwijderd: false, bijgewerkt: new Date().toISOString(), toegevoegd: new Date().toISOString() }), notities: () => ({ bijgewerkt: new Date().toISOString() }), groep_taken: () => ({ klaar: false, door: IK, wie: null, uur: null }), groep_voorstellen: () => ({ stemmen: {}, gekozen: null, door: IK }), groep_links: () => ({ door: IK }), gedeelde_notities: () => ({ door: IK, vak: '', modus: 'lezen', bijgewerkt: new Date().toISOString(), bijgewerkt_door: IK }) };
  let beurt = 1; const raak = r => { Object.defineProperty(r, 'w_', { value: ++beurt, configurable: true, enumerable: false }); return r; };
  function vraag(tabel) {
    const T_ = T[tabel] ||= [], wie = []; let wat = 'lees', w, volgorde = [], van = 0, tot = Infinity, een = '';
    const gelijk_ = (a, b) => String(a) === String(b), pas = r => wie.every(f => f(r));
    const doe_ = () => {
      let l;
      if (wat === 'erbij') { l = [].concat(w).map(x => raak({ id: crypto.randomUUID(), aangemaakt: new Date().toISOString(), ...START[tabel]?.(), ...kopie(x) })); T_.push(...l); }
      else if (wat === 'of') { l = [].concat(w).map(x => { const s = ['id', 'user_id'].find(k => k in x), oud = T_.find(r => s && r[s] === x[s]); if (oud) return raak(Object.assign(oud, kopie(x))); const r = raak(kopie(x)); T_.push(r); return r; }); }
      else { l = T_.filter(pas); if (wat === 'anders') l.forEach(r => raak(Object.assign(r, kopie(w)))); if (wat === 'weg') T[tabel] = T_.filter(r => !pas(r)); }
      if (wat !== 'lees') for (const x of luisteraars) if (x.tabel === tabel) for (const r of l) setTimeout(() => x.f({ new: kopie(r) }));
      for (const [k, op_] of volgorde.slice().reverse()) l = l.slice().sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (op_ ? 1 : -1));
      l = kopie(l.slice(van, tot)); return een ? l.length || een === 'mag' ? { data: l[0] ?? null, error: null } : { data: null, error: { message: 'Niet gevonden.' } } : { data: l, error: null };
    };
    const V = { select: () => V, insert: x => (wat = 'erbij', w = x, V), upsert: x => (wat = 'of', w = x, V), update: x => (wat = 'anders', w = x, V), delete: () => (wat = 'weg', V), eq: (k, x) => (wie.push(r => gelijk_(r[k], x)), V), neq: (k, x) => (wie.push(r => !gelijk_(r[k], x)), V), in: (k, l) => (wie.push(r => l.some(x => gelijk_(r[k], x))), V), not: () => V,
      order: (k, o) => (volgorde.push([k, o?.ascending !== false]), V), limit: x => (tot = van + x, V), range: (a, b) => (van = a, tot = b + 1, V), single: () => (een = 'moet', V), maybeSingle: () => (een = 'mag', V), then: (ja, nee) => later().then(doe_).then(ja, nee), catch: nee => V.then(x => x, nee) };
    return V;
  }
  const RPC = {
    gradus_stand({ p_sinds, p_vast }) {
      inst_.akkoord = PRIVACY; const sinds = Number(p_sinds) || 0, l = p_sinds ? T.items.filter(r => (r.w_ || 0) > sinds) : T.items, deel = { inst: inst_, beheerder: false, koppelingen: T.koppelingen, schakel: [], info: T.app_info[0], vaknamen: [], scholen: T.scholen, vakanties: [], semesters: [], examenperiodes: [], meldingen: T.meldingen, notis: T.notificaties, chat: Math.max(...T.berichten.map(b => b.id)), groepen: T.groepen.map(({ id, naam }) => ({ id, naam })), taken: T.groep_taken, voorstellen: T.groep_voorstellen, activiteit: T.activiteit, notities: T.notities };
      const vast = Object.fromEntries(Object.entries(deel).map(([k, x]) => [k, JSON.stringify(x)]));
      return { sinds: String(beurt), alles: !p_sinds, aantal: T.items.length, items: kopie(l), delen: kopie(Object.fromEntries(Object.entries(deel).filter(([k]) => p_vast?.[k] !== vast[k]))), vast };
    },
    gradus_ids: () => T.items.map(r => [r.soort, r.id]),
    wijzig_instellingen({ p_ops }) { const na = pasToe(inst_, p_ops); for (const k of Object.keys(inst_)) if (!(k in na)) delete inst_[k]; return kopie(Object.assign(inst_, na)); },
    wijzig_item({ p_soort, p_id, p_ops }) { const r = T.items.find(x => x.soort === p_soort && x.id === p_id); raak(r).eigen = pasToe(r.eigen || {}, p_ops); if (r.bron && !Object.keys(r.eigen).length) r.eigen = null; r.bijgewerkt = new Date().toISOString(); return kopie(r); },
    agenda_link_maak() { const sleutel = 'voorbeeld' + Array.from({ length: 34 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); T.agenda_links = [{ user_id: IK, sleutel }]; return sleutel; }, agenda_link_weg() { T.agenda_links = []; return null; },
    chat_stand: () => null, klas_info: () => 3,
    groep_stem({ p_id, p_opties }) { const v = T.groep_voorstellen.find(x => x.id === p_id); v.stemmen = { ...v.stemmen, [IK]: p_opties }; return null; }
  };
  const gebruiker_ = { id: IK, email: 'noor@voorbeeld.be', user_metadata: { wachtwoord: true } }, nietDoe = async () => niet;
  return {
    from: vraag, rpc: (naam, x) => later().then(() => RPC[naam] ? { data: RPC[naam](x || {}), error: null } : niet),
    channel: () => { const k = { on: (_, { table }, f) => (luisteraars.push({ tabel: table, f }), k), subscribe: () => k, unsubscribe: () => {} }; return k; }, removeAllChannels: () => { luisteraars.length = 0; }, removeChannel: () => {},
    storage: { from: () => new Proxy({}, { get: () => nietDoe }) }, functions: { invoke: nietDoe },
    auth: { onAuthStateChange: f => { setTimeout(() => f('INITIAL_SESSION', { user: gebruiker_ })); return { data: { subscription: { unsubscribe() {} } } }; }, getUser: async () => ({ data: { user: gebruiker_ }, error: null }), getSession: async () => ({ data: { session: { user: gebruiker_ } }, error: null }), signOut: async () => { location.href = './'; return { error: null }; }, updateUser: nietDoe, signInWithPassword: nietDoe, signInWithOtp: nietDoe, verifyOtp: nietDoe }
  };
}
