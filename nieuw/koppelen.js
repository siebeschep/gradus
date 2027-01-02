// Koppelen met Smartschool, de eerste keer (4). Op laptop drie stappen die vanzelf groen worden, op gsm één zin en één knop.
// Wordt vóór app.js geladen: hier staan enkel functies.
// De extensie staat nog niet openbaar. Zodra er een link is, komt die hier en verschijnt overal de knop "Extensie installeren".
let EXTENSIE_LINK = '';
const KOPPELSUB = 'Je punten, rooster en taken worden dan automatisch opgehaald.', KOPPELSTAP = 'gradus-koppelstap';
const opGsm = () => smal() || !muis();
// Enkel Chrome zelf. Edge en Opera lijken erop, maar daar komt de extensie niet.
const isChrome = (u = navigator.userAgent) => /Chrom(e|ium)\//.test(u) && !/Edg\/|OPR\/|SamsungBrowser|Vivaldi/.test(u);
const browserNaam = (u = navigator.userAgent) => /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Vivaldi/.test(u) ? 'Vivaldi' : /Safari\//.test(u) && !/Chrome\//.test(u) ? 'Safari' : 'een andere browser';
const gradusAdres = () => location.origin + location.pathname.replace(/index\.html$/, ''); // geen naam of punten in de link
const heeftGegevens = () => agenda().some(e => e.rij?.bron) || lijst('punt').some(p => p.rij?.bron);
// Hoever ben je? 0 = extensie halen, 1 = koppelen, 2 = gegevens komen binnen, 3 = klaar.
const koppelStand = () => gekoppeld ? heeftGegevens() ? 3 : 2 : extensie ? 1 : 0;
function koppelStappen() {
  const nu = koppelStand(), gsm = opGsm();
  const l = [[nu > 0 ? 'De extensie staat klaar' : 'Extensie installeren', gsm ? 'Op je laptop, in Chrome.' : EXTENSIE_LINK ? 'Installeer ze gratis in Chrome.' : 'Ze is nog niet voor iedereen beschikbaar.'], [nu > 1 ? 'Je bent gekoppeld' : 'Meld je aan bij Smartschool', gsm ? '' : 'Doe dit in een ander tabblad en klik daarna op Koppelen. Gradus ziet je wachtwoord niet.'], [nu > 2 ? 'Je gegevens zijn opgehaald' : 'Je gegevens worden opgehaald', nu === 2 ? 'Laat Chrome geopend.' : '']];
  const o = el('ol', 'kstappen', ...l.map(([t, u], i) => { const n = el('li', i < nu ? 'klaar_' : i === nu ? 'nu_' : '', el('i', '', i < nu ? teken_('vink') : String(i + 1)), el('span', 'groei', el('b', '', t), u && (i === nu || gsm && i === 0) ? el('span', '', u) : null)); if (i === nu) n.setAttribute('aria-current', 'step'); return n; }));
  o.setAttribute('aria-label', 'Koppelen in drie stappen'); return o;
}
const andereBrowser = () => el('div', 'kchrome', icoonTegel('M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17M3.500 12h17M12 3.500c4.500 5 4.500 12 0 17M12 3.500c-4.500 5-4.500 12 0 17'), el('span', 'groei', el('b', '', 'Dit werkt enkel in Chrome'), el('span', '', `Je gebruikt nu ${browserNaam()}. Open Gradus in Chrome om te koppelen.`)));
async function stuurLink() {
  const url = gradusAdres(); if (!navigator.share) return kopieer(url, 'Link gekopieerd. Plak ze in een bericht aan jezelf.', null);
  try { await navigator.share({ title: 'Gradus', text: 'Open deze link op je laptop, in Chrome.', url }); } catch (_) { /* zelf gesloten */ }
}
// Wat is er nu te doen? [tekst, actie], of null als er niets te doen valt.
function koppelActie() {
  if (opGsm()) return ['Link naar mijn laptop sturen', stuurLink]; const s = koppelStand();
  if (s === 0 && !isChrome()) return ['Link kopiëren voor Chrome', () => kopieer(gradusAdres(), 'Link gekopieerd. Plak ze in Chrome.', null)];
  if (s === 0) return EXTENSIE_LINK ? ['Extensie installeren', () => { window.open(EXTENSIE_LINK, '_blank', 'noopener'); koppelGehaald = true; if (wizard) tekenInstel(0); else teken(); }] : null;
  return s === 1 ? ['Koppelen', koppel] : null;
}
let koppelGehaald = false;
// Chrome laat een nieuwe extensie pas toe op een pagina die je opnieuw laadt. Wat je al invulde, blijft op dit toestel staan tot je terug bent.
function koppelHerlaad() { try { if (wizard) sessionStorage.setItem(KOPPELSTAP, JSON.stringify({ wie: gebruiker?.id, stap: wizard.stap, w: wizard.w })); } catch (_) {} location.reload(); }
function koppelTerug() { try { const x = JSON.parse(sessionStorage.getItem(KOPPELSTAP) || 'null'); sessionStorage.removeItem(KOPPELSTAP); return x?.wie === gebruiker?.id ? x : null; } catch (_) { return null; } }
const koppelInhoud = () => [koppelStand() === 0 && !opGsm() && !isChrome() ? andereBrowser() : koppelStappen(), koppelGehaald && koppelStand() === 0 ? knop('deelknop', koppelHerlaad, 'Geïnstalleerd, verder') : null].filter(Boolean);
// De laatste stap van het instellen.
function koppelStap() {
  const klaar = koppelStand() > 1, a = klaar ? null : koppelActie(), over = ['Later', () => podSlot(instelKlaar)];
  return { kleur: PKLEUR.koraal, titel: 'Smartschool koppelen', sub: KOPPELSUB, inhoud: opGsm() && !klaar ? [el('p', 'puitl_ groot_', 'Koppelen is eenmalig en gebeurt op je laptop, in Chrome. Daarna zijn je gegevens ook beschikbaar op je gsm.')] : koppelInhoud(), tekst: a ? a[0] : 'Naar Gradus', doe: a?.[1], stil: a ? over : null };
}
// Op Vandaag: één ingeklapte regel.
let koppelOpen = false;
function koppelRegel() {
  const over = 3 - koppelStand(), id = 'koppeluit', a = koppelActie(), uit = el('div', 'kuit', ...koppelInhoud(), a ? knop('knop', a[1], a[0]) : null); uit.id = id; uit.hidden = !koppelOpen;
  const k = knop('regelrij vlak', () => { koppelOpen = !koppelOpen; uit.hidden = !koppelOpen; n.classList.toggle('open', koppelOpen); k.setAttribute('aria-expanded', koppelOpen); }, icoonTegel('M10 14l4-4M9 9l-3 3a3.500 3.500 0 005 5l2-2M15 15l3-3a3.500 3.500 0 00-5-5l-2 2'), el('span', 'groei', el('b', '', koppelStand() === 2 ? 'Je bent gekoppeld' : 'Smartschool koppelen'), el('span', '', koppelStand() === 2 ? 'Je gegevens worden opgehaald' : `Nog ${telTekst(over, 'stap', 'stappen')}`)), el('span', 'klappijl', teken_('M6 9.500l6 6 6-6')));
  k.setAttribute('aria-expanded', koppelOpen); k.setAttribute('aria-controls', id); const n = el('div', 'koppelregel' + (koppelOpen ? ' open' : ''), k, uit); return n;
}
