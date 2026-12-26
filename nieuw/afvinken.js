// Afvinken werkt ook zonder internet. Elk vinkje gaat eerst in een wachtrij op dit toestel, per account, en vertrekt zodra er verbinding is.
// In die wachtrij staan enkel nummers en ja of nee, geen namen. Per taak telt enkel wat je het laatst koos.
// Wordt vóór app.js geladen: hier staan enkel functies.
const AFVINK = 'gradus-afvinken:', AFVINK_NET = 'net', AFVINK_WACHT = 'Bewaard. We sturen het door zodra je internet hebt.';
const afSleutel = () => AFVINK + (gebruiker?.id || ''), afRij = () => gebruiker && !BEKIJK && !VOORBEELD ? bewaard(afSleutel()) || [] : afLos;
let afLos = [], afNr = 0, afLoopt = null; // afLos: in het voorbeeld bewaren we niets
const zetAfRij = l => { if (VOORBEELD || BEKIJK || !gebruiker) afLos = l; else zetBewaard(afSleutel(), l.length ? l : null); };
const afZelfde = (x, y) => x.id === y.id && !!x.groep === !!y.groep;
// Zelfde regel als bij het bewaren: wat gelijk is aan Smartschool, hoeft niet apart te blijven.
const afOps = (r, klaar) => r.bron && klaar === !!r.bron.klaar ? [{ p: ['klaar'], x: true }] : [{ p: ['klaar'], w: klaar }];
function zetKlaarHier(r, klaar) { const e = pasToe(r.eigen || {}, afOps(r, klaar)); r.eigen = r.bron && !Object.keys(e).length ? null : e; vergeet(); }
// Komen er verse gegevens binnen, dan blijft staan wat jij intussen afvinkte.
function legAfvinkOp() {
  const l = afRij(); if (!l.length) return; let anders = false;
  for (const x of l) { if (x.groep) { grAgendaItems = grAgendaItems.filter(t => t.groepTaak !== x.id); continue; } const r = rijen.find(r => r.soort === 'agenda' && r.id === x.id); if (!r || !!({ ...r.bron, ...r.eigen }).klaar === x.klaar) continue; x.was = r.eigen?.klaar ?? null; anders = true; zetKlaarHier(r, x.klaar); }
  if (anders) zetAfRij(l); vergeet();
}
// Ligt het aan de verbinding (of aan de server die even weg is), dan proberen we het later opnieuw. Al de rest is een weigering.
const geenNet = (e, status) => navigator.onLine === false || !status || status === 408 || status === 429 || status >= 500 || /failed to fetch|load failed|network ?error|network request|jwt|niet aangemeld|permission denied for/i.test(e?.message || '');
async function stuurEen(x) {
  if (navigator.onLine === false) return AFVINK_NET; const laat = new Promise(k => setTimeout(() => k({ error: { message: 'NetworkError' }, status: 0 }), 10000));
  const r = !x.groep && rijen.find(r => r.soort === 'agenda' && r.id === x.id); let a;
  try { a = await Promise.race([laat, eigenWijziging(async () => x.groep ? db.from('groep_taken').update({ klaar: x.klaar }).eq('id', x.id) : db.rpc('wijzig_item', { p_soort: 'agenda', p_id: x.id, p_ops: afOps(r || {}, x.klaar) }))]); } catch (e) { a = { error: e, status: 0 }; }
  if (a.error) return geenNet(a.error, a.status) ? AFVINK_NET : a.error.message || 'geweigerd';
  if (r && a.data && afRij().find(y => afZelfde(x, y))?.nr === x.nr) { Object.assign(r, a.data); vergeet(); } return '';
}
function draaiAfTerug(x) {
  if (x.groep) return void laadGroepAgenda().then(() => magTekenen() && teken(), () => {});
  const r = rijen.find(r => r.soort === 'agenda' && r.id === x.id); if (!r) return; const e = { ...r.eigen }; if (x.was === null || x.was === undefined) delete e.klaar; else e.klaar = x.was; r.eigen = r.bron && !Object.keys(e).length ? null : e; vergeet();
  noteerTaak(waarde(r), !!waarde(r).klaar);
}
// Stuurt alles door, één voor één. Geeft per taak terug: '' (gelukt), 'net' of waarom het geweigerd werd.
function stuurAfvink() {
  return afLoopt ||= (async () => {
    const uit = new Map(), ik = gebruiker?.id;
    for (let x, over = 200; over-- && gebruiker?.id === ik && (x = afRij()[0]);) {
      const u = await stuurEen(x); if (gebruiker?.id !== ik) break; uit.set((x.groep ? 'g' : '') + x.id, u); if (u === AFVINK_NET) { for (const y of afRij()) uit.set((y.groep ? 'g' : '') + y.id, u); break; }
      const nu = afRij().find(y => afZelfde(x, y)); if (nu && nu.nr !== x.nr) continue; // intussen veranderde je het weer: dat gaat nu mee
      zetAfRij(afRij().filter(y => !afZelfde(x, y))); if (u) draaiAfTerug(x);
    }
    return uit;
  })().finally(() => { afLoopt = null; });
}
// Vanzelf doorsturen: bij het openen, bij nieuw internet en elke keer dat we de server vragen of er iets nieuws is.
async function afvinkBij() {
  if (!gebruiker || BEKIJK || !afRij().length) return; const mis = [...(await stuurAfvink()).values()].filter(u => u && u !== AFVINK_NET);
  if (mis.length) { if (magTekenen()) teken(); toast(gewoneTaal('Niet gelukt: ' + mis[0]) + (mis.length > 1 ? ` (${mis.length} keer)` : ' Je vinkje is teruggezet.'), null, '', true); }
}
// l = taken, klaar = ja of nee. Het vinkje staat er meteen.
async function vinkAf(l, klaar, zin) {
  if (BEKIJK) return doe(async () => { for (const t of l) if (!t.groepTaak) await bewaarItem('agenda', t.rij, t.rij.bron ? { klaar } : { ...t.rij.eigen, klaar }); });
  const rij = afRij();
  for (const t of l) { const id = t.groepTaak || t.rij.id, oud = rij.findIndex(y => y.id === id && !!y.groep === !!t.groepTaak), r = !t.groepTaak && actueel(t.rij), was = oud >= 0 ? rij.splice(oud, 1)[0].was : r?.eigen?.klaar ?? null; rij.push({ id, ...(t.groepTaak ? { groep: 1 } : {}), klaar, was, nr: Date.now() + '-' + afNr++ }); if (r) zetKlaarHier(r, klaar); }
  zetAfRij(rij); if (l.some(t => t.groepTaak)) { grAgendaItems = grAgendaItems.filter(x => !l.some(t => t.groepTaak === x.groepTaak && t.groepTaak)); vergeet(); if (grPlan.g) grPlan.klaar = false; }
  teken(); const eigen = l.filter(t => !t.groepTaak); for (const t of eigen) await noteerTaak(t, klaar);
  const terug = klaar && eigen.length ? () => vinkAf(eigen.map(t => waarde(actueel(t.rij))), false) : null; if (afLoopt) await afLoopt; const uit = await stuurAfvink(), van = l.map(t => uit.get((t.groepTaak ? 'g' : '') + (t.groepTaak || t.rij.id)) ?? ''), mis = van.find(u => u && u !== AFVINK_NET);
  if (l.some(t => t.groepTaak) && !van.includes(AFVINK_NET)) await laadGroepAgenda().catch(() => {}); teken();
  if (mis) return meldFout('Niet gelukt: ' + mis); if (van.includes(AFVINK_NET)) { toast(AFVINK_WACHT, terug); $('toast').classList.add('grijs'); return; }
  if (klaar && zin) toast(zin, terug);
}
// ---------- afmelden ----------
// Staat er nog iets klaar, dan sturen we het eerst door. Lukt dat niet, dan vragen we het voor we het wissen.
async function meldAf(verder) {
  if (afRij().length) await Promise.race([stuurAfvink(), new Promise(k => setTimeout(k, 3000))]); const n = afRij().length;
  if (n) { await laatKlaar; if (!await bevestig(`${n === 1 ? 'Eén vinkje is' : n + ' vinkjes zijn'} nog niet doorgestuurd. Toch afmelden? Zonder internet gaat dat verloren.`, 'Toch afmelden')) return false; }
  wisAfvink(); await verder(); return true;
}
function wisAfvink() { const ids = afRij().map(x => x.id); if (gebruiker) zetBewaard(afSleutel(), null); afLos = []; const w = (bewaard(WACHTRIJ) || []).filter(x => !ids.includes(x.weg) && !(x.soort === 'taak' && ids.includes(x.item_id))); zetBewaard(WACHTRIJ, w.length ? w : null); }
