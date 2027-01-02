// Beheerapp: geraamte, navigatie, bel, zoeken, meekijken, aanmelden en updates.
const SCHERMNR = { n: 0 };
const staat = () => ({ plek, sub: { ...sub }, open_ });
// Naar een ander scherm. vervang = geen extra stap terug (bv. een rij kiezen op laptop).
function ga(p, s, o = null, vervang = false) {
  sluitPlus(); history.replaceState({ ...history.state, y: scrollY }, ''); if (!vervang) zoek = ''; plek = p; if (s) sub[p] = s; open_ = o; SCHERMNR.n = vervang ? SCHERMNR.n : SCHERMNR.n + 1;
  history[vervang ? 'replaceState' : 'pushState']({ beheer: staat(), n: SCHERMNR.n }, ''); teken(!vervang); if (!vervang) scrollTo(0, 0);
}
const terugNaar = () => { if (SCHERMNR.n > 0) history.back(); else { open_ = null; teken(true); } };
addEventListener('popstate', e => { if (sluitKijken()) return; const s = e.state?.beheer; if (!s) return; plek = s.plek; sub = { ...s.sub }; open_ = s.open_; SCHERMNR.n = e.state.n || 0; zoek = ''; for (const d of ['kies', 'venster']) $(d).close(); teken(true); scrollTo(0, e.state.y || 0); });

const rondKnop = (t, naam, klik, n) => { const k = knop('rk', klik, ikoon(t), n ? el('i', '', n > 9 ? '9+' : n) : null); k.setAttribute('aria-label', naam + (n ? `, ${n} nieuw` : '')); return k; };
const rondMeer = (acties, naam) => { const k = rondKnop('meer', 'Meer acties voor ' + naam, () => menu(k, acties())); k.setAttribute('aria-haspopup', 'menu'); return k; };
const ongelezen = () => notis.filter(n => !n.gelezen).length;
function tekenKop(s) {
  const g = smal(), z = s.zoek ? zoekVeld(s.zoek[0], zoek, w => { zoek = w; s.zoek[1](); }) : null, pag = !!s.terug, segN = s.seg && g ? el('div', 'seg', ...Object.entries(s.seg).map(([k, [t]]) => { const b = knop('', () => ga(plek, k), t); b.setAttribute('aria-pressed', sub[plek] === k); return b; })) : null;
  $('kop').className = 'kop' + (pag ? ' pag' : ''); const vast = [z && !g ? z : pag && g ? null : rondKnop('zoek', 'Zoeken', zoekAlles), pag && g ? null : rondKnop('bel', 'Meldingen voor jou', belVenster, ongelezen())];
  $('kop').replaceChildren(...[el('div', 'kr', pag ? rondKnop('terug', 'Terug', terugNaar) : null, el('div', 'gr', el('h1', '', s.titel), s.sub ? el('p', '', s.sub) : null), ...(s.rechts || []), ...vast), segN, g ? z : null].filter(Boolean)); document.title = `${s.titel}, Gradus Beheer`;
}
const ZIJ = { doen: ['Tonen', () => Object.entries(FILTERS).map(([k, [t, i]]) => [k, t, i, k === 'klaar' ? 0 : taken(k).length])], mensen: ['Tonen', () => Object.entries(MFILTER).map(([k, [t, i]]) => [k, t, i, k === 'groepen' ? groepen.length : mensen(k).length])], scholen: ['Bekijken', () => Object.entries(SSUB).map(([k, [t, i]]) => [k, t, i])], gradus: ['Bekijken', () => Object.entries(GSUB).map(([k, [t, i]]) => [k, t, i])], systeem: ['Bekijken', () => Object.entries(YSUB).map(([k, [t, i]]) => [k, t, i])] };
const LOGO = () => { const s = document.createElement('span'); s.innerHTML = '<svg class="blogo" width="38" height="38" viewBox="0 0 1024 1024" aria-hidden="true"><rect class="lgv" width="1024" height="1024" rx="280"/><rect class="lgl" x="250" y="186" width="68" height="652" rx="34"/><circle class="lgr" cx="284" cy="690" r="92" fill="#8FD3FF" stroke-width="28"/><rect class="lgl" x="478" y="186" width="68" height="652" rx="34"/><circle class="lgr" cx="512" cy="512" r="92" fill="#5BE08A" stroke-width="28"/><rect class="lgl" x="706" y="186" width="68" height="652" rx="34"/><circle class="lgr" cx="740" cy="334" r="92" fill="#FFC629" stroke-width="28"/></svg>'; return s.firstChild; };
// De balk op gsm blijft staan: alles staat meteen juist en schuift daarna enkel met transform naar zijn nieuwe plaats.
const rustig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function menuMaat() {
  const nav = $('menu'), k = nav.querySelector('[aria-current]'); if (!smal() || !nav.offsetWidth) return; nav.style.removeProperty('--naam');
  nav.style.setProperty('--naam', Math.ceil(Math.max(...[...nav.querySelectorAll('button>span')].map(n => n.scrollWidth))) + 'px'); if (k) { nav.style.setProperty('--sx', k.offsetLeft + 'px'); nav.style.setProperty('--sb', k.offsetWidth + 'px'); }
}
addEventListener('resize', menuMaat); document.fonts?.ready.then(menuMaat);
function tekenBalk(n) {
  const nav = $('menu'); if (!nav.children.length) nav.append(...Object.entries(PLEK).map(([k, [t]]) => { const b = knop('', () => ga(k, k === 'mensen' || k === 'doen' ? 'alles' : null), menuTeken(k), el('span', '', t)); b.dataset.plek = k; b.setAttribute('aria-label', t); return b; }));
  const l = [...nav.children], was = l.find(b => b.hasAttribute('aria-current')), nu = l.find(b => b.dataset.plek === plek), doen = l[0]; doen.querySelector('i')?.remove(); if (n && plek !== 'doen') doen.append(el('i', '', n > 9 ? '9+' : n)); doen.setAttribute('aria-label', 'To-do' + (n ? `, ${n} wachten` : '')); if (was === nu) return menuMaat();
  const glij = was && smal() && !rustig(), maat = () => l.map(b => b.firstChild.getBoundingClientRect().left), voor = glij && maat(); l.forEach(b => b.getAnimations().forEach(a => a.cancel())); was?.removeAttribute('aria-current'); nu.setAttribute('aria-current', 'page'); menuMaat();
  if (glij) { const na = maat(); l.forEach((b, i) => { const d = voor[i] - na[i]; if (Math.abs(d) >= .5) b.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); }); }
}
// De balk met de klok heeft de kleur van wat bovenaan ligt: de kop, het plusmenu of de waas van een venster. iOS leest die van een onzichtbaar strookje en
// onthoudt de kleur per element: bij elke wissel komt er een nieuw, vóór een open venster (popover), en even later nog eens als de animatie klaar is.
const kleurDelen = t => { t = String(t).trim(); if (t[0] === '#') { const h = t.length < 6 ? [...t.slice(1)].map(c => c + c).join('') : t.slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); } return (t.match(/[\d.]+/g) || []).map(Number); };
const mengKleur = (k, over, a) => `rgb(${kleurDelen(k).slice(0, 3).map((v, i) => Math.round(v * (1 - a) + over[i] * a)).join(', ')})`;
let randWas = '', randLaag = null, randTijd = 0;
function klokKleur(nog) {
  const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), lagen = [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')), laag = lagen.at(-1) || null; let k = !wie ? v('--grond') : !$('bekijk').hidden ? v('--kop') : smal() ? v(PLEK[plek][2]) : v('--grond');
  if (wie && document.body.classList.contains('plusopen')) k = mengKleur(k, kleurDelen(v('--grond')), .95); const w = kleurDelen(v('--waas')); for (const _ of lagen) k = mengKleur(k, w, w[3] ?? 1);
  if (nog !== true && k === randWas && laag === randLaag) return; const voor = laag || nog !== true && randLaag; randWas = k; randLaag = laag; $('balkmeta').content = k;
  const oud = $('bovenrand'), n = oud.cloneNode(false); n.removeAttribute('popover'); n.style.backgroundColor = k; oud.remove(); document.body.prepend(n); if (voor && n.showPopover) { n.popover = 'manual'; n.showPopover(); }
  clearTimeout(randTijd); if (nog !== true) randTijd = setTimeout(() => { if (!document.hidden) klokKleur(true); }, 450);
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => klokKleur()); new MutationObserver(() => klokKleur()).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['open', 'hidden'] });
for (const w of ['visibilitychange', 'pageshow']) addEventListener(w, () => { if (!document.hidden) { randWas = ''; klokKleur(); } }, true);
function tekenMenu() {
  const n = geladen ? taken().length : 0, maak = (klas, k, [t]) => { const b = knop(klas, () => ga(k, k === 'mensen' || k === 'doen' ? 'alles' : null), menuTeken(k), el('span', '', t), k === 'doen' && n ? el('i', '', n) : null); if (k === plek) b.setAttribute('aria-current', 'page'); return b; };
  document.body.style.setProperty('--p', `var(${PLEK[plek][2]})`); tekenBalk(n); klokKleur();
  const [kop, l] = ZIJ[plek], ik = wieIs(wie); $('zij').replaceChildren(el('div', 'hs', LOGO(), el('div', '', el('b', '', 'Gradus'), el('small', '', 'Beheer'))), ...Object.entries(PLEK).map(([k, x]) => maak('m', k, x)), ...(geladen ? [el('h4', '', kop), ...l().map(([k, t, i, a]) => { const b = knop('q', () => { if (plek === 'gradus') voorWieF = 'iedereen'; ga(plek, k); }, ikoon(i), t, a ? el('em', '', a) : null); if (sub[plek] === k) b.setAttribute('aria-current', 'true'); return b; })] : []),
    el('div', 'ond', (() => { const k = knop('plus', () => menu(k, PLUS.map(([t, , , doe]) => [t, doe])), ikoon('plus'), 'Toevoegen'); return k; })(), knop('wie', () => ga('gradus', 'app'), tegel((ik ? naamVan(ik) : 'S').charAt(0).toUpperCase(), '#fff', '#16181D', 34), ik ? naamVan(ik) : 'Jij')));
}
function teken(vers = false) {
  tekenMenu(); if (!geladen) { tekenKop({ titel: PLEK[plek][0], sub: 'Even laden' }); return $('scherm').replaceChildren(el('div', 'skel'), el('div', 'skel'), el('div', 'skel')); }
  const s = SCHERM[plek](), act = document.activeElement, inZoek = act?.type === 'search' && $('kop').contains(act); tekenKop(s); $('scherm').classList.toggle('vers', vers); $('scherm').classList.toggle('smalin', !!s.smalL); $('scherm').replaceChildren(...s.inhoud.filter(Boolean)); if (inZoek) { const i = $('kop').querySelector('input[type=search]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }
  if (vers) { clearTimeout(teken.t); teken.t = setTimeout(() => $('scherm').classList.remove('vers'), 700); }
}

// ---------- toevoegen ----------
const PLUS = [['Demo-account', 'proef', '--geel', () => nieuweDemo()], ['Bericht aan leerlingen', 'mail', '--koraal', () => { ber = { soort: 'iedereen', doel: '', titel: '', tekst: '', scherm: 'vandaag' }; ga('gradus', 'berichten'); }], ['School', 'school', '--groen', () => schoolVenster()], ['Vakantie of vrije dag', 'zon', '--groen', () => periodeVenster('vakantie')], ['Examenperiode', 'potlood', '--groen', () => periodeVenster('examen')], ['Semester', 'kalender', '--groen', () => periodeVenster('semester')], ['Andere naam voor een vak', 'boek', '--groen', () => vaknaamVenster()]];
function sluitPlus() { document.querySelector('.pluslaag')?.remove(); document.body.classList.remove('plusopen'); klokKleur(); $('plus').setAttribute('aria-expanded', 'false'); $('plus').setAttribute('aria-label', 'Toevoegen'); $('scherm').inert = $('kop').inert = false; }
$('plus').append(ikoon('plus'));
$('plus').onclick = () => {
  if (document.body.classList.contains('plusopen')) return sluitPlus(); if (!geladen) return; const l = el('div', 'pluslaag vers', el('h2', '', 'Wat wil je toevoegen?'), ...PLUS.map(([t, i, k, doe]) => kleed(knop('pluskeus', () => { sluitPlus(); doe(); }, tegel(i, `var(${k})`, '#16181D'), el('span', '', t)), `var(${k})`))); [...l.querySelectorAll('.pluskeus')].forEach((b, i, a) => b.style.setProperty('--nr', a.length - 1 - i)); l.addEventListener('click', e => { if (e.target === l) sluitPlus(); });
  $('app').append(l); document.body.classList.add('plusopen'); klokKleur(); $('plus').setAttribute('aria-expanded', 'true'); $('plus').setAttribute('aria-label', 'Sluiten'); $('scherm').inert = $('kop').inert = true;
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') sluitPlus(); if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && geladen && $('bekijk').hidden) { e.preventDefault(); zoekAlles(); } });

// ---------- zoeken in alles ----------
function zoekAlles() {
  const uit = el('div'), naar = (...a) => () => { sluit(); ga(...a); }, vaste = [...Object.entries(PLEK).map(([k, [t, i]]) => [t, '', tegel(i), naar(k, k === 'mensen' || k === 'doen' ? 'alles' : null)]), ['Demo-accounts', '', tegel('proef'), naar('mensen', 'demo')], ['Kalender', 'Vakanties, examens en semesters', tegel('kalender'), naar('scholen', 'kalender')], ['Vaknamen', '', tegel('boek'), naar('scholen', 'vaknamen')], ['Berichten', 'Stuur een melding', tegel('mail'), naar('gradus', 'berichten')], ['Onderhoud en privacy', '', tegel('slot'), naar('gradus', 'app')], ...PLUS.map(([t, i, , doe]) => ['Nieuw: ' + t.toLowerCase(), 'Toevoegen', tegel(i), () => { sluit(); doe(); }])];
  const toon = q => { const s = q.trim().toLowerCase(), p = s ? gebruikers.filter(g => vindt(g, s)).slice(0, 8).map(g => rij(persoonTegel(g), naamVan(g), waar(g), persoonLab(g), naar('mensen', demoVan(g.id) ? 'demo' : 'alles', demoVan(g.id) ? { t: 'demo', id: g.id } : { t: 'persoon', id: g.id }))) : [], sc = s ? scholen.filter(x => `${x.naam} ${x.gemeente} ${x.afkorting}`.toLowerCase().includes(s)).slice(0, 5).map(x => rij(tegel('school', kleurVan(x.id)), x.naam, x.gemeente || NIVEAUS[x.niveau], null, () => { sluit(); setTimeout(() => schoolVenster(x)); })) : [], v = vaste.filter(x => !s || `${x[0]} ${x[1]}`.toLowerCase().includes(s)).slice(0, s ? 6 : 9).map(([t, u, i, doe]) => rij(i, t, u, null, doe)); const l = [...p, ...sc, ...v]; uit.replaceChildren(...(l.length ? l : [leeg('zoek', 'Niets gevonden')])); };
  toon(''); const z = zoekVeld('Mensen, scholen en schermen', '', toon, true); venster({ titel: 'Zoeken', inhoud: [z, uit] }); const i = z.querySelector('input'); if (muis()) i.focus(); i.onkeydown = e => { const k = [...uit.querySelectorAll('button')]; if (e.key === 'Enter') { e.preventDefault(); k[0]?.click(); } if (e.key === 'ArrowDown') { e.preventDefault(); k[0]?.focus(); } };
  uit.onkeydown = e => { const k = [...uit.querySelectorAll('button')], n = k.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); k[n + 1]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (k[n - 1] || i).focus(); } };
}

// ---------- kijken zoals de leerling ----------
function kijkVenster(naam, onder, src, extra) {
  const f = el('iframe'); f.src = src; f.title = 'Gradus van ' + naam; f.allow = 'clipboard-write'; $('bekijk').replaceChildren(el('div', 'kr', rondKnop('terug', 'Terug naar beheer', () => history.back()), el('div', 'gr', el('b', '', naam), el('span', '', onder)), extra), f); $('bekijk').hidden = false; document.body.style.overflow = 'hidden'; $('app').inert = true; history.pushState({ kijkt: true, beheer: staat(), n: SCHERMNR.n }, '');
}
function bekijk(id) { const g = wieIs(id), d = demoVan(id); if (!g) return; if (d) return openDemo(d); kijkVenster(naamVan(g), 'Je kijkt mee. Wat je hier aanpast, geldt meteen.', '../nieuw/index.html?bekijk=' + encodeURIComponent(id)); }
function sluitKijken() { const o = $('bekijk'); if (o.hidden) return false; o.hidden = true; o.replaceChildren(); document.body.style.overflow = ''; $('app').inert = false; ververs(); return true; }
// Hernoemd terwijl je meekeek: daarna kan je kiezen of je het meldt.
addEventListener('message', e => { if (e.origin === location.origin && e.data?.gradusMeld && e.source === document.querySelector('#bekijk iframe')?.contentWindow) { const m = e.data.gradusMeld; toast('Aangepast.', () => stuurVenster(m), 'Meld het'); } });

// ---------- de bel en pushmeldingen ----------
const PUSH = 'gradus-push-beheer', NAAR = { 'admin:meldingen': ['doen', 'alles'], 'admin:rapporten': ['doen', 'alles'], 'admin:scholen': ['doen', 'alles'], 'admin:gebruikers': ['mensen', 'alles'] }; let pushAan = false, wie = null, startScherm = new URLSearchParams(location.search).get('scherm');
const pushKan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
async function belVenster() {
  const l = notis.map(n => { const t = { 'admin:meldingen': ['vlag', 'var(--koraal)'], 'admin:rapporten': ['praat', 'var(--blauw)'], 'admin:scholen': ['school', 'var(--groen)'], 'admin:gebruikers': ['persoon', 'var(--geel)'] }[n.scherm] || ['bel', 'var(--geel)']; return rij(tegel(t[0], t[1], '#16181D'), n.titel, n.tekst, el('small', '', geleden(n.aangemaakt, true)), () => { sluit(); ga(...(NAAR[n.scherm] || ['doen', 'alles'])); }); });
  venster({ titel: 'Voor jou', sub: ongelezen() ? `${ongelezen()} nieuw` : null, inhoud: l.length ? [el('div', '', ...l)] : [leeg('bel', 'Nog geen meldingen', 'Fouten, nieuwe scholen en nieuwe mensen komen hier.')], voet: [!pushAan && pushKan() ? knop('kn vol', e => zetPushAan(null, e.currentTarget), 'Zet meldingen aan op dit toestel') : null, l.length ? knop('kn s', async () => { const ids = notis.map(n => n.id); notis = []; sluit(); teken(); await db.from('notificaties').delete().in('id', ids); }, 'Wis alles') : null].filter(Boolean) });
  const ids = notis.filter(n => !n.gelezen).map(n => n.id); if (ids.length) { notis.forEach(n => { n.gelezen = true; }); teken(); await db.from('notificaties').update({ gelezen: true }).in('id', ids); }
}
const abonnement = async () => (await navigator.serviceWorker.getRegistration('../'))?.pushManager.getSubscription();
async function pushDoor(s) { const j = s.toJSON(); ok(await db.rpc('push_aanmelden_beheer', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_toestel: (/iPhone|iPad|Android|Mac/.exec(navigator.userAgent)?.[0] || 'Computer') + ' (beheer)' })); localStorage.setItem(PUSH, wie); pushAan = true; }
async function volgPush() { if (!pushKan()) return; try { const s = await abonnement(); pushAan = !!s && Notification.permission === 'granted' && (localStorage.getItem(PUSH) === wie || localStorage.getItem('gradus-push') === wie && localStorage.getItem(PUSH) !== 'uit'); if (pushAan) await pushDoor(s); if (plek === 'gradus' && sub.gradus === 'app' && !$('venster').open) teken(); } catch (_) {} }
async function zetPushAan(s, k) {
  const mislukt = t => { s?.setAttribute('aria-checked', 'false'); toast(t); }; if (await Notification.requestPermission() !== 'granted') return mislukt('Meldingen zijn niet toegestaan. Zet ze aan bij de instellingen van je toestel.');
  const werk = async () => { try { await navigator.serviceWorker.register('../sw.js'); const reg = await navigator.serviceWorker.getRegistration('../'), sl = ok(await db.rpc('push_sleutel')); await pushDoor(await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(sl) })); toast('Meldingen staan aan op dit toestel.'); if (k) sluit(); } catch (e) { mislukt('Aanzetten lukt niet: ' + e.message); } }; return k ? bezig(k, werk) : werk();
}
// Uitzetten geldt enkel voor beheer: krijgt Gradus zelf ook meldingen op dit toestel, dan blijven die.
async function zetPushUit(s) { try { const a = await abonnement(); localStorage.setItem(PUSH, 'uit'); if (a) { const r = await db.rpc('push_afmelden_beheer', { p_endpoint: a.endpoint }); if (r.error) throw new Error(r.error.message); if (r.data === false) { localStorage.setItem(PUSH, wie); s.setAttribute('aria-checked', 'true'); return toast('Gradus zelf krijgt hier ook meldingen. Zet ze eerst daar uit.'); } } pushAan = false; toast('Geen beheermeldingen meer op dit toestel.'); } catch (e) { localStorage.setItem(PUSH, wie); s.setAttribute('aria-checked', 'true'); mis(e); } }
navigator.serviceWorker?.addEventListener('message', async e => { if (e.data?.gradus !== 'open' || !wie) return; await ververs(); sluitKijken(); sluit(); ga(...(NAAR[e.data.scherm] || ['doen', 'alles'])); });

// ---------- laden, aanmelden en updates ----------
const inGebruik = () => $('venster').open || $('kies').open || !$('bekijk').hidden || menuNu || document.body.classList.contains('plusopen') || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
let laadt = null; const ververs = () => laadt ||= laad().then(() => { if (!inGebruik() || !$('scherm').querySelector('form')) teken(); }).catch(e => { if (geladen) return toast('Kon niet vernieuwen: ' + e.message); tekenKop({ titel: PLEK[plek][0] }); $('scherm').replaceChildren(leeg('alarm', 'Kon niet laden', e.message), Object.assign(knop('kn', ververs, 'Probeer opnieuw'), { style: 'justify-self:center' })); }).finally(() => { laadt = null; });
addEventListener('focus', () => { if (wie && !inGebruik()) ververs(); }); setInterval(() => { if (!document.hidden && wie && !inGebruik()) ververs(); }, 60000);
matchMedia('(max-width:820px)').addEventListener('change', () => { if (wie) { sluitPlus(); teken(); } });
$('login').onsubmit = e => { e.preventDefault(); bezig($('loginknop'), async () => { $('loginstatus').textContent = ''; const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('wachtwoord').value }); if (error) $('loginstatus').textContent = /fetch|network|load/i.test(error.message) ? 'Geen verbinding.' : 'E-mailadres of wachtwoord klopt niet.'; else $('wachtwoord').value = ''; }); };
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const id = sessie?.user?.id || null; if (id && id === wie) return; wie = id; geladen = false; $('app').hidden = !id; $('aanmelden').hidden = !!id; klokKleur();
  if (!id) { gebruikers = []; demos = []; meldingen = []; notis = []; items = null; pushAan = false; for (const d of ['kies', 'venster']) $(d).close(); return; }
  history.replaceState({ beheer: staat(), n: 0 }, '', location.pathname); teken(); const { data, error } = await db.rpc('is_beheerder');
  if (!error && data !== true) { $('app').hidden = true; $('aanmelden').hidden = false; $('loginstatus').textContent = 'Dit account heeft geen toegang tot de beheerapp.'; wie = null; klokKleur(); return; }
  await ververs(); if (startScherm) { ga(...(NAAR[startScherm] || ['doen', 'alles']), null, true); startScherm = null; } kijkVersie(); volgPush();
}, 0));
const VERSIE = document.querySelector('meta[name=versie]').content; let genegeerd = null;
async function kijkVersie() { try { const v = (await (await fetch('versie.json?t=' + Date.now(), { cache: 'no-store' })).json()).versie, u = $('update'); if (v === VERSIE || v === genegeerd) { u.hidden = true; return; } if (!u.hidden) return; u.replaceChildren(el('b', '', 'Er is een nieuwe versie'), knop('kn k', async e => { e.currentTarget.classList.add('bezig'); await Promise.all(['./', ...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x => (x.src || x.href).replace(/\?.*/, ''))].map(f => fetch(f, { cache: 'reload' }).catch(() => {}))); location.reload(); }, 'Vernieuw'), Object.assign(knop('meer', () => { genegeerd = v; u.hidden = true; }, ikoon('kruis')), { ariaLabel: 'Later' })); u.hidden = false; } catch (_) {} }
setInterval(() => { if (!document.hidden && wie) kijkVersie(); }, 60000);
