// Gegevens: bron = wat uit Smartschool komt, eigen = wat jij aanpaste. Jij ziet de combinatie.
const db = supabase.createClient(GRADUS.url, GRADUS.sleutel);
let geladen = false; // pas na laden weten we of het account al ingesteld is
let scholen = null; // null = lijst (nog) niet geladen
let rijen = [], inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' };
const IGNOREER = ['ongelezen'];
const vast = x => JSON.stringify(x, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
const gelijk = (a, b) => vast(a ?? null) === vast(b ?? null);
const zonder = o => o && Object.fromEntries(Object.entries(o).filter(([k]) => !IGNOREER.includes(k)));
const waarde = r => ({ ...r.bron, ...r.eigen, id: r.id, rij: r });
const lijst = soort => rijen.filter(r => r.soort === soort && !r.verwijderd).map(waarde);
// Een verschil: Smartschool heeft iets nieuws op een plek die jij aanpaste (of verwijderde).
function verschilt(r) {
  if (!r.bron || !r.gezien) return false;
  if (r.verwijderd) return !gelijk(zonder(r.bron), zonder(r.gezien));
  return Object.keys(r.eigen || {}).some(k => !gelijk(r.bron[k], r.gezien[k]) && !gelijk(r.bron[k], r.eigen[k]));
}
const fout = e => { if (e) throw new Error(e.message); };
// Na herladen (bv. bij terugkeren naar het tabblad) zijn de rijen nieuw: altijd de huidige nemen.
const actueel = r => r && (rijen.find(x => x.soort === r.soort && x.id === r.id) || r);

async function laad() {
  const alles = [];
  for (let van = 0; ; van += 1000) {
    const { data, error } = await db.from('items').select('soort,id,bron,eigen,gezien,verwijderd').order('soort').order('id').range(van, van + 999);
    fout(error);
    alles.push(...data);
    if (data.length < 1000) break;
  }
  const { data, error } = await db.from('instellingen').select('data').maybeSingle();
  fout(error);
  rijen = alles;
  inst = { ...inst, ...data?.data };
  geladen = true;
  await laadScholen();
}
async function laadScholen() {
  const { data, error } = await db.from('scholen').select('id,naam,afkorting,gemeente,niveau,dw,status').order('naam');
  if (!error && Array.isArray(data)) scholen = data;
}
const schoolVan = id => scholen?.find(s => s.id === id);
async function zetRij(r, w) {
  r = actueel(r);
  const { error } = await db.from('items').update({ ...w, bijgewerkt: new Date().toISOString() }).eq('soort', r.soort).eq('id', r.id);
  fout(error);
  Object.assign(r, w);
}
// velden = de volledige inhoud uit het formulier; enkel wat afwijkt van Smartschool wordt bewaard.
async function bewaarItem(soort, r, velden) {
  r = actueel(r);
  if (!r) {
    const nieuw = { soort, id: 'eigen-' + crypto.randomUUID(), bron: null, eigen: velden, gezien: null, verwijderd: false };
    const { error } = await db.from('items').insert(nieuw);
    fout(error);
    rijen.push(nieuw);
    return;
  }
  if (!r.bron) return zetRij(r, { eigen: velden });
  const nu = { ...r.bron, ...r.eigen };
  const eigen = { ...r.eigen };
  for (const [k, v] of Object.entries(velden)) {
    if (gelijk(v, r.bron[k] ?? (typeof v === 'boolean' ? false : Array.isArray(v) ? [] : ''))) delete eigen[k];
    else if (!gelijk(v, nu[k])) eigen[k] = v;
  }
  const leeg = !Object.keys(eigen).length;
  // Een openstaand verschil op een veld dat je nu niet aanraakte, blijft openstaan.
  const gezien = { ...r.bron };
  for (const k of Object.keys(r.eigen || {})) if (!(k in velden) && r.gezien && !gelijk(r.bron[k], r.gezien[k])) gezien[k] = r.gezien[k];
  await zetRij(r, { eigen: leeg ? null : eigen, gezien: leeg ? null : gezien });
}
async function verwijderItem(r) {
  r = actueel(r);
  if (r.bron) return zetRij(r, { verwijderd: true, gezien: r.bron });
  const { error } = await db.from('items').delete().eq('soort', r.soort).eq('id', r.id);
  fout(error);
  const i = rijen.indexOf(r);
  if (i >= 0) rijen.splice(i, 1);
}
const neemSmartschool = r => zetRij(r, { eigen: null, gezien: null, verwijderd: false });
const houdMijn = r => zetRij(r, { gezien: actueel(r).bron });
// Terugzetten behoudt wat je zelf had aangepast.
const herstel = r => zetRij(r, { verwijderd: false, gezien: actueel(r).eigen ? actueel(r).bron : null });
async function bewaarInst(w) {
  Object.assign(inst, w);
  const { data } = await db.auth.getUser();
  const { error } = await db.from('instellingen').upsert({ user_id: data.user.id, data: inst });
  fout(error);
}
