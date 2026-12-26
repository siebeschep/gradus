// Gegevens: bron = wat uit Smartschool komt, eigen = wat jij aanpaste. Jij ziet de combinatie.
// ?demo opent een demo-account vanuit de beheerapp: met een eigen sessie, zodat je zelf aangemeld blijft.
const DEMO = new URLSearchParams(location.search).has('demo');
// ?voorbeeld: rondkijken met verzonnen gegevens. nieuw/voorbeeld.js is dan geladen en speelt databank; er vertrekt of blijft niets.
const VOORBEELD = typeof voorbeeldDb === 'function';
const db = VOORBEELD ? voorbeeldDb() : DEMO ? supabase.createClient(GRADUS.url, GRADUS.sleutel, { auth: { storage: sessionStorage, storageKey: 'gradus-demo' } }) : supabase.createClient(GRADUS.url, GRADUS.sleutel);
// Beheerapp: ?bekijk=<gebruiker> toont Gradus met de gegevens van die leerling. De database laat dat enkel aan de beheerder toe.
const BEKIJK = new URLSearchParams(location.search).get('bekijk');
const viaBeheer = async (naam, velden) => { const { data, error } = await db.rpc(naam, velden); fout(error); return data; };
const beheerItem = (r, eigen, verwijderd) => viaBeheer('beheer_pas_item', { p_user: BEKIJK, p_soort: r.soort, p_id: r.id, p_eigen: eigen ?? null, p_verwijderd: !!verwijderd });
async function laadBekijk() {
  const g = (await viaBeheer('beheer_gebruikers')).find(x => x.id === BEKIJK);
  if (!g) throw new Error('Deze gebruiker bestaat niet meer.');
  const alles = [];
  for (const soort of ['punt', 'agenda', 'vak', 'bestand', 'bericht']) for (let van = 0; ; van += 1000) {
    const { data, error } = await db.rpc('beheer_items', { p_user: BEKIJK, p_soort: soort }).range(van, van + 999);
    fout(error);
    alles.push(...data.map(r => ({ ...r, soort })));
    if (data.length < 1000) break;
  }
  const mijn = await db.from('instellingen').select('data').maybeSingle();
  rijen = alles;
  inst = { methode: 'punten', pw: {}, thema: mijn.data?.data?.thema || '', naam: g.naam || g.email, niveau: g.niveau, school: g.school, klas: g.klas, jaar: g.jaar, aandeel: g.aandeel ?? 40, ingesteld: true };
  await haalVakRegels();
  geladen = true;
  await Promise.all([laadScholen(), laadExtra()]);
  await laadVakanties();
}
let geladen = false; // pas na laden weten we of het account al ingesteld is
let meldingen = [];
let scholen = null; // null = lijst (nog) niet geladen
let rijen = [], inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' };
// Wat uit Smartschool komt, ligt vast (de database weigert elke wijziging behalve afvinken).
const vast = x => JSON.stringify(x, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
const gelijk = (a, b) => vast(a ?? null) === vast(b ?? null);
// Instellingen: enkel wijzigingen gaan weg, en wat een ander toestel veranderde komt mee terug. Wat nog moet vertrekken blijft staan.
const instRij = maakWachtrij(ops => eigenWijziging(async () => { const { data, error } = await db.rpc('wijzig_instellingen', { p_ops: ops }); fout(error); return data; }));
let instBasis = {};
function neemInst() {
  const nu = instRij.straks();
  for (const k of Object.keys(nu)) { const w = leerWacht.has(k) ? pasToe({ [k]: nu[k] }, verschil({ [k]: instBasis[k] }, { [k]: inst[k] }))[k] : nu[k]; if (!wGelijk(w, inst[k])) inst[k] = wKopie(w); }
  instBasis = wKopie(nu); vergeet();
}
let vakRegels = []; // andere vaknamen van de beheerder
const wieBenIk = () => ({ id: BEKIJK || gebruiker?.id, school: inst.school, niveau: inst.niveau });
const waardeVers = (r, wie) => ({ ...vakInItem(vakRegels, r.soort, r, { ...r.bron, ...r.eigen }, wie), id: r.id, rij: r, toegevoegd: r.toegevoegd || r.bijgewerkt || null });
// Een item wordt pas opnieuw opgebouwd als er iets aan veranderd is, en binnen één tekening wordt elke lijst maar één keer gemaakt.
const rijGeheugen = new WeakMap(); let tikGeheugen = null;
const vergeet = () => { tikGeheugen = null; };
function perTik(sleutel, maak) {
  if (!tikGeheugen) { tikGeheugen = new Map(); queueMicrotask(vergeet); }
  const g = tikGeheugen; if (g.has(sleutel)) return g.get(sleutel);
  const w = maak(); g.set(sleutel, w); return w;
}
function waarde(r) {
  const wie = perTik('wie', wieBenIk), o = rijGeheugen.get(r);
  if (o && o.b === r.bron && o.e === r.eigen && o.t === r.bijgewerkt && o.v === vakRegels && o.id === wie.id && o.s === wie.school && o.n === wie.niveau) return o.uit;
  const uit = waardeVers(r, wie); rijGeheugen.set(r, { b: r.bron, e: r.eigen, t: r.bijgewerkt, v: vakRegels, id: wie.id, s: wie.school, n: wie.niveau, uit }); return uit;
}
const haalVakRegels = async () => { const v = await db.from('vaknamen').select('id,van,sleutel,naar,bereik,doel'); if (!v.error && Array.isArray(v.data)) vakRegels = v.data; };
const lijstVers = soort => [...rijen.filter(r => r.soort === soort && !r.verwijderd).map(waarde), ...(soort === 'agenda' ? grAgendaItems : [])];
const lijst = soort => perTik('l|' + soort, () => lijstVers(soort)).slice(); // altijd een eigen kopie: wie hem sorteert, stoort niemand
const fout = e => { if (e) throw new Error(e.message); };
// Na herladen (bv. bij terugkeren naar het tabblad) zijn de rijen nieuw: altijd de huidige nemen.
const actueel = r => r && (rijen.find(x => x.soort === r.soort && x.id === r.id) || r);

// Alles komt in één vraag. Daarna vraagt de app enkel wat er sinds het vorige antwoord veranderde, met de vingerafdruk van elk deel dat ze al heeft.
let standSinds = null, standVast = {}, rijBeurt = 0, standVers = false, deelRauw = {}; // rijBeurt telt elke eigen wijziging: een antwoord dat intussen verouderd is, tellen we niet mee
const vergeetStand = () => { standSinds = null; standVast = {}; standVers = false; deelRauw = {}; };
const rijSleutel = r => r.soort + '|' + r.id, opVolgorde = l => l.sort((a, b) => a.soort < b.soort ? -1 : a.soort > b.soort ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const eigenWijziging = async f => { rijBeurt++; try { return await f(); } finally { rijBeurt++; } };
// Heel veel items (duizenden) komen in stukken.
async function alleRijen() {
  const pagina = van => db.from('items').select('soort,id,bron,eigen,gezien,verwijderd,bijgewerkt,toegevoegd').order('soort').order('id').range(van, van + 999), alles = [];
  for (let van = 0; ; van += 4000) { const l = await Promise.all([0, 1000, 2000, 3000].map(n => pagina(van + n))); for (const r of l) { fout(r.error); alles.push(...r.data); } if (l.at(-1).data.length < 1000) return alles; }
}
const DEEL = {
  inst: w => { const was = vast(inst); instRij.zet(w); neemInst(); return vast(inst) !== was; },
  beheerder: w => { beheerder = w === true; }, koppelingen: w => zetKoppelingen(w), schakel: w => { schakel = w; }, info: w => { onderhoud = { aan: !!w?.onderhoud, tekst: w?.onderhoud_tekst || '' }; }, vaknamen: w => { vakRegels = w; }, scholen: w => { scholen = w; },
  vakanties: w => { vakanties = w; }, semesters: w => { semesters = w; }, examenperiodes: w => { examenperiodesBeheer = w; }, meldingen: w => { meldingen = w; }, notis: w => { notis = w; }, chat: () => {}, activiteit: w => neemActiviteit(w), notities: w => { notities = w; }
};
// Wat van de databank (of uit de kopie op dit toestel) komt, op zijn plaats zetten. Geeft terug welke delen echt anders zijn.
function neemDelen(delen, wie) {
  const uit = []; for (const [k, w] of Object.entries(delen)) if (DEEL[k] && DEEL[k](w) !== false) uit.push(k);
  if (['groepen', 'taken', 'voorstellen'].some(k => k in delen)) { neemGroepAgenda(deelRauw, wie); uit.push('groepen'); } return uit;
}
// Geeft terug wat er echt veranderde (een Set), of null als het antwoord niet meer telt.
async function haalStand() {
  const wie = gebruiker?.id, beurt = rijBeurt, { data: d, error } = await db.rpc('gradus_stand', { p_sinds: standSinds, p_vast: standVast }); fout(error);
  if (!d || typeof d !== 'object') throw new Error('Geen antwoord.');
  const telt = () => wie === gebruiker?.id && (!geladen || beurt === rijBeurt), nieuw = new Set(); let l = d.teveel ? await alleRijen() : d.items; if (!telt()) return null;
  if (d.alles || d.teveel) { l = opVolgorde(l); if (!geladen || vast(l.map(r => [r.soort, r.id, r.bron, r.eigen, r.verwijderd])) !== vast(rijen.map(r => [r.soort, r.id, r.bron, r.eigen, r.verwijderd]))) nieuw.add('items'); rijen = l; }
  else {
    if (l.length) {
      const plek = new Map(rijen.map((r, i) => [rijSleutel(r), i])); let erbij = false, uit = rijen.slice();
      for (const r of l) { const i = plek.get(rijSleutel(r)); if (i === undefined) { uit.push(r); erbij = true; nieuw.add('items'); } else { if (!['bron', 'eigen', 'gezien', 'verwijderd'].every(k => gelijk(uit[i][k], r[k]))) nieuw.add('items'); uit[i] = r; } }
      rijen = erbij ? opVolgorde(uit) : uit;
    }
    // Klopt het aantal niet, dan is er iets verdwenen: vragen wat er nog is.
    if (rijen.length !== d.aantal) {
      const r = await db.rpc('gradus_ids'); fout(r.error); if (!telt()) return null; const er = new Set(r.data.map(x => x[0] + '|' + x[1])), over = rijen.filter(x => er.has(rijSleutel(x)));
      if (over.length < er.size) { vergeetStand(); vergeet(); return haalStand(); } // hier ontbreekt iets: opnieuw beginnen
      if (over.length !== rijen.length) nieuw.add('items'); rijen = over;
    }
  }
  Object.assign(deelRauw, d.delen); for (const k of neemDelen(d.delen, wie)) nieuw.add(k);
  standSinds = d.sinds; standVast = d.vast; geladen = standVers = true; legAfvinkOp(); vergeet(); if (l.length || Object.keys(d.delen).length || nieuw.size) kopieStraks(); return nieuw;
}
const laad = () => BEKIJK ? laadBekijk() : haalStand();
async function laadScholen() {
  const { data, error } = await db.from('scholen').select('id,naam,afkorting,gemeente,niveau,dw,status').order('naam');
  if (!error && Array.isArray(data)) scholen = data;
}
const schoolVan = id => scholen?.find(s => s.id === id);
async function zetRij(r, w) {
  r = actueel(r);
  if (BEKIJK) { const nieuw = { ...r, ...w }; await beheerItem(r, nieuw.eigen, nieuw.verwijderd); Object.assign(r, w); return; }
  // Meteen in de app tonen, en terugdraaien als het opslaan mislukt.
  const oud = Object.fromEntries(Object.keys(w).map(k => [k, r[k]]));
  Object.assign(r, w); vergeet();
  try {
    const { error } = await eigenWijziging(() => db.from('items').update({ ...w, bijgewerkt: new Date().toISOString() }).eq('soort', r.soort).eq('id', r.id));
    fout(error);
  } catch (e) { Object.assign(r, oud); vergeet(); throw e; }
}
async function wijzigRij(r, ops) {
  if (!ops.length) return;
  if (BEKIJK) return zetRij(r, { eigen: pasToe(r.eigen || {}, ops) });
  const oud = r.eigen; r.eigen = pasToe(oud || {}, ops); vergeet();
  try { const { data, error } = await eigenWijziging(() => db.rpc('wijzig_item', { p_soort: r.soort, p_id: r.id, p_ops: ops })); fout(error); Object.assign(r, data); vergeet(); }
  catch (e) { r.eigen = oud; vergeet(); throw e; }
}
// velden = de volledige inhoud uit het formulier; enkel wat afwijkt van Smartschool wordt bewaard.
async function bewaarItem(soort, r, velden) {
  const toen = r?.eigen || {}; // zoals het was toen je begon: enkel wat jij veranderde gaat weg
  r = actueel(r);
  if (!r) {
    const nieuw = { soort, id: 'eigen-' + crypto.randomUUID(), bron: null, eigen: velden, gezien: null, verwijderd: false };
    if (BEKIJK) await beheerItem(nieuw, velden);
    else fout((await eigenWijziging(() => db.from('items').insert(nieuw))).error);
    rijen.push(nieuw); vergeet();
    return;
  }
  if (!r.bron) return wijzigRij(r, verschil(toen, { ...toen, ...Object.fromEntries(Object.entries(velden).filter(([k, v]) => k in toen || v !== '')) }));
  const nu = { ...r.bron, ...r.eigen };
  const eigen = { ...r.eigen };
  for (const [k, v] of Object.entries(velden)) {
    if (gelijk(v, r.bron[k] ?? (typeof v === 'boolean' ? false : Array.isArray(v) ? [] : '')) && !(k === (soort === 'vak' ? 'naam' : 'vak') && vakRegel(vakRegels, v, wieBenIk()))) delete eigen[k];
    else if (!gelijk(v, nu[k])) eigen[k] = v;
  }
  if (!BEKIJK) return wijzigRij(r, verschil(r.eigen || {}, eigen));
  const leeg = !Object.keys(eigen).length;
  // Een openstaand verschil op een veld dat je nu niet aanraakte, blijft openstaan.
  const gezien = { ...r.bron };
  for (const k of Object.keys(r.eigen || {})) if (!(k in velden) && r.gezien && !gelijk(r.bron[k], r.gezien[k])) gezien[k] = r.gezien[k];
  await zetRij(r, { eigen: leeg ? null : eigen, gezien: leeg ? null : gezien });
}
async function verwijderItem(r) {
  r = actueel(r);
  if (r.bron) return zetRij(r, { verwijderd: true, gezien: r.bron });
  if (BEKIJK) await beheerItem(r, r.eigen, true);
  else fout((await eigenWijziging(() => db.from('items').delete().eq('soort', r.soort).eq('id', r.id))).error);
  const i = rijen.indexOf(r);
  if (i >= 0) rijen.splice(i, 1);
  vergeet();
}
// Terugzetten behoudt wat je zelf had aangepast.
const herstel = r => zetRij(r, { verwijderd: false, gezien: actueel(r).eigen ? actueel(r).bron : null });
