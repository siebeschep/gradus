// Meldingen: het belletje, de lijst, pushberichten op dit toestel en de voorkeuren.
var notis = [];
const MELD_STANDAARD = { examen: true, examenUur: '18:00', tas: true, tasUur: '19:00', taken: true, nieuw: true, studie: true, week: true, uur: '16:00', dagen: 1, studieUur: '19:00', weekDag: 7, weekUur: '17:00' };
const meldKeuze = () => ({ ...MELD_STANDAARD, ...Object.fromEntries(['berichten', 'toets', 'taak', 'bestand', 'anders'].map(k => [k, inst.meld?.nieuw ?? true])), puntTekst: 'effect', ...inst.meld }); // wat er nieuw is op Smartschool was eerst één keuze: 'nieuw'

async function laadNotis() {
  const r = await db.from('notificaties').select('id,titel,tekst,scherm,aangemaakt,gelezen').not('soort', 'in', '(admin,chat)').order('aangemaakt', { ascending: false }).limit(50);
  if (!r.error && Array.isArray(r.data)) notis = r.data;
}
const ongelezen = () => notis.filter(n => !n.gelezen).length;
function tekenBel() {
  const b = $('bel'), n = ongelezen();
  b.hidden = !gebruiker || !!BEKIJK || (!aan('meldingen') && !notis.length);
  b.querySelector('i').textContent = n > 9 ? '9+' : n || '';
  b.querySelector('i').hidden = !n;
  b.setAttribute('aria-label', n ? `${n > 9 ? '9+' : n} ongelezen ${n === 1 ? 'melding' : 'meldingen'}` : 'Meldingen');
  if (gebruiker && !BEKIJK && !VOORBEELD && 'setAppBadge' in navigator) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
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
  const koppelen = naam === 'smartschool' && !isHoger(); // het seintje dat er niets meer binnenkomt
  if (koppelen) { profielPagina = 'extensie'; if (laatAf) instelVak = null; naam = 'profiel'; }
  scherm = SCHERMEN[naam] && zichtbaar(naam) ? naam : 'vandaag';
  detail = false; zoek = ''; gr.open = null; gr.wacht = false;
  if ($('venster').open) $('venster').close();
  teken(); naarHoogte(0);
  const n = notis.find(x => x.id === Number(id));
  if (n) markeer([n]);
}
function notiVenster() {
  const inPop = !smal(), d = inPop ? { close: () => sluitPop() } : $('venster'), kop = el('h3', '', 'Meldingen'); kop.id = 'vtitel'; // laptop: paneeltje aan het belletje
  const regels = notis.map(n => knop('noti' + (n.gelezen ? '' : ' nieuw'), () => { sluitPop(); markeer([n]); openScherm(n.scherm, n.id); },
    el('b', '', n.titel), n.tekst ? el('span', '', n.tekst) : null, el('small', 'mut', wanneer(n.aangemaakt))));
  const sluitK = knop('detailknop', () => d.close(), ikoon('M6 6l12 12M18 6L6 18')); sluitK.setAttribute('aria-label', 'Sluiten');
  const inhoud = el('div', 'notivak', el('div', 'notikop', kop, sluitK), regels.length ? el('div', 'notilijst', ...(() => { const nu = new Date().toDateString(), vers = notis.map(n => new Date(n.aangemaakt).toDateString() === nu), i = vers.indexOf(false); return vers.includes(true) && i > 0 ? [el('h4', '', 'Vandaag'), ...regels.slice(0, i), el('h4', '', 'Eerder'), ...regels.slice(i)] : regels; })()) : el('p', 'mut', 'Nog geen meldingen.'),
    el('div', 'knoppen', knop('knop stil', () => { d.close(); scherm = 'profiel'; profielPagina = 'meldingen'; teken(); }, 'Instellingen'),
      notis.length ? knop('knop stil', async () => { const ids = notis.map(n => n.id); notis = []; tekenBel(); d.close(); await db.from('notificaties').delete().in('id', ids); }, 'Alles wissen') : null));
  if (inPop) { const b = $('bel'); openPop(inhoud, b.getBoundingClientRect(), { klas: 'notipop', rechts: true, van: b }); kop.tabIndex = -1; kop.focus({ preventScroll: true }); }
  else { delete d.dataset.uitleg; delete d.dataset.haal; d.replaceChildren(inhoud); toonDialoog(d); }
  markeer(notis);
}

// ---------- pushberichten op dit toestel ----------
const PUSH = 'gradus-push', PUSH_BEHEER = 'gradus-push-beheer';
const beheerPush = () => !!gebruiker && localStorage.getItem(PUSH_BEHEER) === gebruiker.id;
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
  if (VOORBEELD) return toast('Dit is een voorbeeld. Dat kan met je eigen account.');
  // Eerst de toestemming vragen: dat mag alleen meteen na een tik.
  if (await Notification.requestPermission() !== 'granted') { teken(); return toast('Meldingen staan uit op je toestel. Schakel ze in bij de instellingen van je browser.'); }
  try {
    await navigator.serviceWorker.register('../sw.js');
    const reg = await navigator.serviceWorker.ready;
    const { data: sleutel, error } = await db.rpc('push_sleutel');
    fout(error);
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: sleutelBytes(sleutel) });
    await meldAanServer(sub);
    localStorage.setItem(PUSH, gebruiker.id); pushAan = true;
    toast('Meldingen staan aan op dit toestel.');
  } catch (e) { meldFout('Inschakelen mislukt: ' + e.message); }
  teken();
}
async function zetPushUit() {
  try {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) {
      await db.from('push_abonnementen').delete().eq('endpoint', sub.endpoint);
      // De beheerder houdt zijn beheerdersmeldingen op dit toestel.
      if (beheerPush()) { const j = sub.toJSON(); await db.rpc('push_aanmelden_beheer', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_toestel: toestelNaam() + ' (beheer)' }); }
      else await sub.unsubscribe();
    }
  } catch (_) {}
  localStorage.removeItem(PUSH); pushAan = false; teken();
}
// Na het aanmelden: nagaan of dit toestel al meldingen krijgt. Afgemeld of ander account: stoppen.
async function volgPush() {
  if (DEMO || VOORBEELD) return;
  if (!kanPush() || BEKIJK) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
    // Enkel voor de beheerapp aangemeld: zo laten.
    if (sub && beheerPush() && localStorage.getItem(PUSH) !== gebruiker.id) { pushAan = false; return; }
    // iOS wist soms de opslag van de app: dan hoort dit toestel nog steeds bij mij als de server het van mij kent.
    if (sub && gebruiker && localStorage.getItem(PUSH) !== gebruiker.id) {
      const { data: mijn } = await db.from('push_abonnementen').select('endpoint').eq('endpoint', sub.endpoint).limit(1);
      if (mijn?.length) localStorage.setItem(PUSH, gebruiker.id);
    }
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
let startMelding = ['melding', 'scherm'].some(k => new URLSearchParams(location.search).has(k)) ? new URLSearchParams(location.search) : null;
function volgStartMelding() {
  if (!startMelding || !geladen) return;
  const p = startMelding; startMelding = null;
  history.replaceState(history.state, '', location.pathname);
  openScherm(p.get('scherm'), p.get('melding'));
}

// ---------- je eerste toets ----------
// Bij het instellen vragen we niets over meldingen. Pas als er een toets in je agenda staat, weet je waarvoor het dient. Het blijft bij één keer.
const eersteToets = () => zichtbareAgenda().filter(t => isToets(t) && !t.klaar && new Date(t.van) > new Date()).sort((a, b) => new Date(a.van) - new Date(b.van))[0];
let toetsVraagOpen = null;
const vraagKan = () => !(toetsVraagOpen || !laatAf || !geladen || !standVers || BEKIJK || DEMO || VOORBEELD || podAan() || wizard || pop || !aan('meldingen') || !['vandaag', 'agenda'].includes(scherm) || pushToestel() !== 'uit' || document.querySelector('dialog[open]'));
// Het venster van beide vragen: een blad op gsm, een kaart rechtsonder op laptop.
function vraagBlad({ titel, tekst, klein, ja, doe }) {
  const d = el(smal() ? 'dialog' : 'section', 'toetsvraag'), wie = document.activeElement;
  const klaar = k => { if (!toetsVraagOpen) return; toetsVraagOpen = null; d.close?.(); d.remove(); if (muis()) wie?.focus?.({ preventScroll: true }); doe(k); };
  const h = el('h3', '', titel), tegel_ = el('span', 'vt', ikoon('M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0')); h.id = 'tvkop_'; h.tabIndex = -1; d.setAttribute('aria-labelledby', 'tvkop_'); if (!smal()) d.setAttribute('role', 'dialog');
  d.append(el('div', 'tvkop', tegel_, h), el('p', '', tekst), el('small', '', klein), el('div', '', knop('knop', () => klaar(true), ja), knop('knop stil', () => klaar(false), 'Later')));
  toetsVraagOpen = d; d.addEventListener('cancel', e => { e.preventDefault(); klaar(false); }); d.addEventListener('keydown', e => { if (e.key === 'Escape' && !smal()) { e.stopPropagation(); klaar(false); } });
  document.body.append(d); if (smal()) d.showModal(); h.focus({ preventScroll: true });
}
function toetsVraag() {
  if (alsApp && kanPush() && !pushNagekeken || appVraag() || appGevraagd || inst.toetsvraag !== 'straks' || !vraagKan()) return;
  const t = eersteToets(); if (!t) return; const dag = dagTekst(t.van), uur = t.heleDag ? '' : ` om ${uurVan(t.van)}`;
  vraagBlad({ titel: 'Je eerste toets is toegevoegd', tekst: `${vakKaal(t.vak || '') || titelTaak(t)}, ${dag}${uur}. Wil je de dag voor een toets of taak een herinnering?`, klein: 'Dan krijg je ook een melding bij nieuwe punten en berichten. De rest kies je bij Profiel.', ja: 'Herinneringen inschakelen', doe: async ja => {
    const bewaar = bewaarInst({ toetsvraag: ja ? 'ja' : 'nee', ...(ja ? { meld: { ...meldKeuze(), taken: true, tas: false, studie: false, week: false } } : {}) }).catch(e => meldFout('Mislukt: ' + e.message)); // enkel aanzetten waar je ja op zei
    if (ja) await zetPushAan(); await bewaar;
  } });
}
// Net op je beginscherm gezet? Dan is dat voor je toestel een nieuwe app, zonder meldingen. Eén keer vragen per toestel en per account.
// Haal je de app weg en zet je ze er opnieuw op, dan is ook dit vergeten en vraagt Gradus het opnieuw.
const APPVRAAG = 'gradus-appvraag'; let pushNagekeken = false, appGevraagd = false;
function appVraag() {
  if (!alsApp || !pushNagekeken || Notification.permission !== 'default' || localStorage.getItem(APPVRAAG) === gebruiker?.id || !vraagKan()) return false;
  appGevraagd = true;
  vraagBlad({ titel: 'Meldingen inschakelen?', tekst: 'Je krijgt dan een melding bij nieuwe punten, berichten en toetsen, ook als Gradus dicht is.', klein: 'Bij Instellingen kies je waarvoor je meldingen krijgt.', ja: 'Inschakelen', doe: ja => { try { localStorage.setItem(APPVRAAG, gebruiker.id); } catch (_) {} if (ja) zetPushAan(); } });
  return true;
}

// ---------- voorkeuren ----------
const opBeginscherm = () => !(installStappen() && /iPhone|iPad/.test(navigator.userAgent));
// Voor het instelscherm van de eerste keer.
// Elk kwartier van 6 tot 23 uur: een eigen uurveld past op iPhone niet netjes.
const UREN = Array.from({ length: 69 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String(i % 4 * 15).padStart(2, '0')}`);
