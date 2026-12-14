// Meldingen: het belletje, de lijst, pushberichten op dit toestel en de voorkeuren.
var notis = [];
const MELD_STANDAARD = { examen: true, examenUur: '18:00', taken: true, nieuw: true, studie: true, week: true, uur: '16:00', dagen: 1, studieUur: '19:00', weekDag: 7, weekUur: '17:00' };
const meldKeuze = () => ({ ...MELD_STANDAARD, ...inst.meld });

async function laadNotis() {
  const r = await db.from('notificaties').select('id,titel,tekst,scherm,aangemaakt,gelezen').order('aangemaakt', { ascending: false }).limit(50);
  if (!r.error && Array.isArray(r.data)) notis = r.data;
}
const ongelezen = () => notis.filter(n => !n.gelezen).length;
function tekenBel() {
  const b = $('bel'), n = ongelezen();
  b.hidden = !gebruiker || !!BEKIJK || (!aan('meldingen') && !notis.length);
  b.querySelector('i').textContent = n > 9 ? '9+' : n || '';
  b.querySelector('i').hidden = !n;
  b.setAttribute('aria-label', n ? `Meldingen: ${n} ongelezen` : 'Meldingen');
  if (gebruiker && !BEKIJK && 'setAppBadge' in navigator) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
async function markeer(lijst_) {
  const ids = lijst_.filter(n => !n.gelezen).map(n => n.id);
  if (!ids.length) return;
  notis.forEach(n => { if (ids.includes(n.id)) n.gelezen = true; });
  tekenBel();
  await db.from('notificaties').update({ gelezen: true }).in('id', ids);
}
// Naar het scherm dat bij de melding hoort.
function openScherm(naam, id) {
  scherm = SCHERMEN[naam] && zichtbaar(naam) ? naam : 'vandaag';
  detail = false; zoek = '';
  if ($('venster').open) $('venster').close();
  teken(); naarHoogte(0);
  const n = notis.find(x => x.id === Number(id));
  if (n) markeer([n]);
}
function notiVenster() {
  const d = $('venster'), kop = el('h3', '', 'Meldingen'); kop.id = 'vtitel';
  const regels = notis.map(n => knop('noti' + (n.gelezen ? '' : ' nieuw'), () => { markeer([n]); openScherm(n.scherm, n.id); },
    el('b', '', n.titel), n.tekst ? el('span', '', n.tekst) : null, el('small', 'mut', wanneer(n.aangemaakt))));
  delete d.dataset.uitleg; delete d.dataset.ophalen;
  d.replaceChildren(el('div', '', kop, regels.length ? el('div', 'notilijst', ...regels) : el('p', 'mut', 'Nog geen meldingen.'),
    el('div', 'knoppen', knop('knop', () => d.close(), 'Sluiten'),
      notis.length ? knop('knop stil', async () => { const ids = notis.map(n => n.id); notis = []; tekenBel(); d.close(); await db.from('notificaties').delete().in('id', ids); }, 'Wis alles') : null,
      knop('knop stil', () => { d.close(); scherm = 'profiel'; teken(); $('meldinstel')?.scrollIntoView({ behavior: 'smooth' }); }, 'Instellingen'))));
  toonDialoog(d);
  markeer(notis);
}

// ---------- pushberichten op dit toestel ----------
const PUSH = 'gradus-push';
const kanPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let pushAan = false;
const toestelNaam = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Computer');
const sleutelBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
async function meldAanServer(sub) {
  const j = sub.toJSON();
  const { error } = await db.rpc('push_aanmelden', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_toestel: toestelNaam() });
  fout(error);
}
async function zetPushAan() {
  // Eerst de toestemming vragen: dat mag alleen meteen na een tik.
  if (await Notification.requestPermission() !== 'granted') { teken(); return toast('Meldingen zijn niet toegestaan.'); }
  try {
    await navigator.serviceWorker.register('sw.js');
    const reg = await navigator.serviceWorker.ready;
    const { data: sleutel, error } = await db.rpc('push_sleutel');
    fout(error);
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: sleutelBytes(sleutel) });
    await meldAanServer(sub);
    localStorage.setItem(PUSH, gebruiker.id); pushAan = true;
    toast('Meldingen staan aan op dit toestel.');
  } catch (e) { meldFout('Aanzetten lukt niet: ' + e.message); }
  teken();
}
async function zetPushUit() {
  try {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) { await db.from('push_abonnementen').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  } catch (_) {}
  localStorage.removeItem(PUSH); pushAan = false; teken();
}
// Na het aanmelden: nagaan of dit toestel al meldingen krijgt. Afgemeld of ander account: stoppen.
async function volgPush() {
  if (!kanPush() || BEKIJK) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
    if (sub && (!gebruiker || localStorage.getItem(PUSH) !== gebruiker.id)) { await sub.unsubscribe(); localStorage.removeItem(PUSH); pushAan = false; return; }
    pushAan = !!sub && Notification.permission === 'granted';
    if (pushAan) await meldAanServer(sub);
  } catch (_) {}
}
navigator.serviceWorker?.addEventListener('message', async e => {
  if (e.data?.gradus !== 'open' || !gebruiker) return;
  await laadNotis(); openScherm(e.data.scherm, e.data.id);
});
// Geopend vanuit een melding terwijl Gradus dicht was.
let startMelding = new URLSearchParams(location.search).has('melding') ? new URLSearchParams(location.search) : null;
function volgStartMelding() {
  if (!startMelding || !geladen) return;
  const p = startMelding; startMelding = null;
  history.replaceState(null, '', location.pathname);
  openScherm(p.get('scherm'), p.get('melding'));
}

// ---------- voorkeuren ----------
function meldInstelKaart() {
  if (BEKIJK || !aan('meldingen')) return null;
  const k = meldKeuze();
  // Niet hertekenen bij elke wijziging: dan springt het uur- of keuzeveld weg.
  const bewaar = w => bewaarInst({ meld: { ...meldKeuze(), ...w } }).catch(e => meldFout('Niet gelukt: ' + e.message));
  const vink = (sleutel, naam) => { const i = el('input'); Object.assign(i, { type: 'checkbox', checked: k[sleutel] }); i.onchange = () => bewaar({ [sleutel]: i.checked }); return el('label', 'keuze heledag', i, naam); };
  const tijd = (sleutel, naam) => { const i = el('input'); Object.assign(i, { type: 'time', value: k[sleutel] }); i.onchange = () => { if (i.value) bewaar({ [sleutel]: i.value }); }; return el('label', '', naam, i); };
  const lijst_ = (sleutel, naam, opties) => { const s = el('select'); for (const [w, t] of opties) s.append(new Option(t, w)); s.value = k[sleutel]; s.onchange = () => bewaar({ [sleutel]: Number(s.value) }); return el('label', '', naam, s); };
  let toestel;
  if (installStappen() && /iPhone|iPad/.test(navigator.userAgent)) toestel = [el('p', '', 'Op iPhone en iPad werken meldingen alleen in de app op je beginscherm. Zet Gradus daar eerst op en open het van daaruit.')];
  else if (!kanPush()) toestel = [el('p', 'mut', 'Deze browser ondersteunt geen pushmeldingen. Je ziet ze wel bij het belletje.')];
  else if (Notification.permission === 'denied') toestel = [el('p', 'mut', 'Meldingen zijn geblokkeerd voor Gradus. Zet ze aan bij de instellingen van je toestel of browser.')];
  else toestel = [el('p', 'mut', pushAan ? 'Dit toestel krijgt pushmeldingen.' : 'Dit toestel krijgt nog geen pushmeldingen.'),
    el('div', 'knoppen', ...(pushAan ? [knop('knop stil', async () => { const { error } = await db.rpc('push_proef'); toast(error ? 'Niet gelukt: ' + error.message : 'Verstuurd. Je krijgt ze binnen een minuut.'); }, 'Stuur een testmelding'), knop('knop stil', zetPushUit, 'Uitzetten op dit toestel')]
      : [knop('knop', zetPushAan, 'Meldingen aanzetten op dit toestel')]))];
  const kaart_ = kaart('Meldingen', ...toestel,
    el('h4', '', 'Waarvoor'),
    vink('taken', 'Taken en toetsen'),
    el('div', 'tweevelden', lijst_('dagen', 'Hoeveel dagen vooraf', [[0, 'Dezelfde dag'], [1, '1 dag'], [2, '2 dagen'], [3, '3 dagen'], [7, '1 week']]), tijd('uur', 'Om')),
    vink('examen', 'Examens: de avond ervoor'),
    el('div', 'tweevelden', tijd('examenUur', 'Om')),
    vink('nieuw', 'Nieuwe punten en berichten'),
    vink('studie', 'Studiemoment en streak'),
    el('div', 'tweevelden', tijd('studieUur', 'Als je nog niets deed, om')),
    vink('week', 'Weekoverzicht'),
    el('div', 'tweevelden', lijst_('weekDag', 'Dag', [[1, 'Maandag'], [5, 'Vrijdag'], [6, 'Zaterdag'], [7, 'Zondag']]), tijd('weekUur', 'Om')),
    el('p', 'mut', 'Berichten van de beheerder komen altijd.'));
  kaart_.id = 'meldinstel';
  return kaart_;
}
