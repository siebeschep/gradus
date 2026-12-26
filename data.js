// Gegevens: bron = wat uit Smartschool komt, eigen = wat jij aanpaste. Jij ziet de combinatie.
// ?demo opent een demo-account vanuit de beheerapp: met een eigen sessie, zodat je zelf aangemeld blijft.
const DEMO = new URLSearchParams(location.search).has('demo');
const db = DEMO ? supabase.createClient(GRADUS.url, GRADUS.sleutel, { auth: { storage: sessionStorage, storageKey: 'gradus-demo' } }) : supabase.createClient(GRADUS.url, GRADUS.sleutel);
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
const IGNOREER = ['ongelezen'];
// Wat uit Smartschool komt, ligt vast (de database weigert elke wijziging behalve afvinken).
const vast = x => JSON.stringify(x, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
const gelijk = (a, b) => vast(a ?? null) === vast(b ?? null);
const zonder = o => o && Object.fromEntries(Object.entries(o).filter(([k]) => !IGNOREER.includes(k)));
// Instellingen: enkel wijzigingen gaan weg, en wat een ander toestel veranderde komt mee terug. Wat nog moet vertrekken blijft staan.
const instRij = maakWachtrij(async ops => { const { data, error } = await db.rpc('wijzig_instellingen', { p_ops: ops }); fout(error); return data; });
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

// Kern: je items en instellingen. Zodra die er zijn kan het scherm getekend worden.
async function laadKern() {
  const kolommen = 'soort,id,bron,eigen,gezien,verwijderd,bijgewerkt,toegevoegd';
  const wie = gebruiker?.id;
  const pagina = (van, tel) => db.from('items').select(kolommen, tel ? { count: 'exact' } : undefined).order('soort').order('id').range(van, van + 999);
  const instVraag = db.from('instellingen').select('data').maybeSingle();
  const schakelVraag = db.from('schakelaars').select('bereik,doel,functie,stand'); // bepaalt welke onderdelen zichtbaar zijn
  const namenVraag = haalVakRegels();
  const eerste = await pagina(0, true);
  fout(eerste.error);
  const alles = [...eerste.data];
  if (eerste.data.length === 1000) {
    // Totaal bekend: de rest tegelijk ophalen in plaats van na elkaar.
    if (typeof eerste.count === 'number') {
      const paginas = [];
      for (let van = 1000; van < eerste.count; van += 1000) paginas.push(pagina(van, false));
      for (const r of await Promise.all(paginas)) { fout(r.error); alles.push(...r.data); }
    } else {
      for (let van = 1000; ; van += 1000) { const r = await pagina(van, false); fout(r.error); alles.push(...r.data); if (r.data.length < 1000) break; }
    }
  }
  const { data, error } = await instVraag;
  fout(error);
  const s = await schakelVraag;
  await namenVraag;
  if (wie !== gebruiker?.id) return; // intussen een ander account op dit toestel
  if (!s.error && Array.isArray(s.data)) schakel = s.data;
  rijen = alles;
  instRij.zet(data?.data); neemInst();
  geladen = true;
}
// De rest (scholen, vakanties, meldingen, ...) heeft de items niet nodig: tegelijk laden.
async function laadRest() {
  const m = db.from('meldingen').select('id,soort,item_id,titel,tekst,status,antwoord,aangemaakt').order('aangemaakt', { ascending: false }).limit(50)
    .then(r => { if (!r.error && Array.isArray(r.data)) meldingen = r.data; });
  await Promise.all([laadScholen(), laadVakanties(), laadExtra(), laadNotis(), db.rpc('is_beheerder').then(r => { beheerder = r.data === true; }),
    laadGroepAgenda().catch(() => { /* groepen zijn extra */ }), m]);
}
async function laad() {
  if (BEKIJK) return laadBekijk();
  const rest = laadRest();
  await laadKern();
  await rest;
}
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
    const { error } = await db.from('items').update({ ...w, bijgewerkt: new Date().toISOString() }).eq('soort', r.soort).eq('id', r.id);
    fout(error);
  } catch (e) { Object.assign(r, oud); vergeet(); throw e; }
}
async function wijzigRij(r, ops) {
  if (!ops.length) return;
  if (BEKIJK) return zetRij(r, { eigen: pasToe(r.eigen || {}, ops) });
  const oud = r.eigen; r.eigen = pasToe(oud || {}, ops); vergeet();
  try { const { data, error } = await db.rpc('wijzig_item', { p_soort: r.soort, p_id: r.id, p_ops: ops }); fout(error); Object.assign(r, data); vergeet(); }
  catch (e) { r.eigen = oud; vergeet(); throw e; }
}
// velden = de volledige inhoud uit het formulier; enkel wat afwijkt van Smartschool wordt bewaard.
async function bewaarItem(soort, r, velden) {
  const toen = r?.eigen || {}; // zoals het was toen je begon: enkel wat jij veranderde gaat weg
  r = actueel(r);
  if (!r) {
    const nieuw = { soort, id: 'eigen-' + crypto.randomUUID(), bron: null, eigen: velden, gezien: null, verwijderd: false };
    if (BEKIJK) await beheerItem(nieuw, velden);
    else fout((await db.from('items').insert(nieuw)).error);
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
  else fout((await db.from('items').delete().eq('soort', r.soort).eq('id', r.id)).error);
  const i = rijen.indexOf(r);
  if (i >= 0) rijen.splice(i, 1);
  vergeet();
}
// Terugzetten behoudt wat je zelf had aangepast.
const herstel = r => zetRij(r, { verwijderd: false, gezien: actueel(r).eigen ? actueel(r).bron : null });
