// Beheerapp van Gradus: bouwstenen, gegevens, vensters en velden. Enkel voor wie in de tabel "beheerders" staat; de database weigert al de rest.
const db = supabase.createClient(GRADUS.url, GRADUS.sleutel);
const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.flat().filter(x => x !== null && x !== undefined && x !== false && x !== '').map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const smal = () => matchMedia('(max-width:820px)').matches;
const muis = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
function ikoon(n, klas = '') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + klas); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TEKEN[n] || n); s.append(p); return s; }
function tegel(n, k, o, m) { const t = el('span', 'vt', TEKEN[n] ? ikoon(n) : n); if (k) { t.style.setProperty('--k', k); t.style.setProperty('--o', o || '#fff'); } if (m) t.style.setProperty('--m', m + 'px'); t.setAttribute('aria-hidden', 'true'); return t; }
const KLEUREN = ['#2264DC', '#C81E98', '#2B8315', '#7440E0', '#00798F', '#C2440C', '#D6006F'];
const kleurVan = t => KLEUREN[[...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % KLEUREN.length];
const lab = (t, k, o) => { const l = el('span', 'lab', t); if (k) { l.style.setProperty('--k', k); l.style.setProperty('--o', o || '#16181D'); } return l; };
const rij = (links, titel, sub, rechts, klik, klas = '') => { const i = [links, el('span', 'tk', el('b', '', titel), sub ? el('span', '', sub) : null), rechts]; return klik ? knop('rij ' + klas, klik, ...i) : el('div', 'rij ' + klas, ...i); };
const pijl = () => ikoon('pijl');
const deel = (titel, rechts, ...inhoud) => el('section', '', el('div', 'dk', el('h3', '', titel), rechts), ...inhoud);
const leeg = (teken, titel, sub) => el('div', 'leeg', tegel(teken), el('b', '', titel), sub ? el('span', '', sub) : null);
const hoofd = t => t.charAt(0).toUpperCase() + t.slice(1);
const tel = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const kleed = (n, k, o) => { n.style.setProperty('--k', k); if (o) n.style.setProperty('--o', o); return n; };

// ---------- woorden ----------
const NIVEAUS = { secundair: 'Secundair', hogeschool: 'Hogeschool', universiteit: 'Universiteit' };
const kortDag = d => new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
const dagKort = d => new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' });
const vandaagS = () => new Date().toLocaleDateString('sv-SE');
function geleden(d, kort) {
  if (!d) return 'nog nooit'; const x = new Date(d), min = Math.round((Date.now() - x) / 6e4), nul = t => { const q = new Date(t); q.setHours(0, 0, 0, 0); return q; }, dagen = Math.round((nul(Date.now()) - nul(x)) / 864e5);
  if (min < 5) return 'nu'; if (min < 60) return kort ? `${min} min` : `${min} min geleden`; if (dagen === 0) return kort ? `${Math.floor(min / 60)} u` : `${Math.floor(min / 60)} u geleden`; if (dagen === 1) return 'gisteren';
  return x.toLocaleDateString('nl-BE', dagen < 7 ? { weekday: kort ? 'short' : 'long' } : { day: 'numeric', month: 'short' }).replace('.', '');
}

// ---------- gegevens ----------
let gebruikers = [], demos = [], scholen = [], vakanties = [], semesters = [], examens = [], vakRegels = [], schakel = [], meldingen = [], rapporten = [], groepen = [], leden = [], ledenTel = {}, notis = [], verstuurd = null, info = { contact: '', ouder: '' }, geladen = false;
const ok = ({ data, error }) => { if (error) throw new Error(/fetch|network|load failed/i.test(error.message) ? 'Geen verbinding.' : error.message); return data; };
const lijst = r => Array.isArray(r.data) ? r.data : [];
async function laad() {
  const [g, s, i, m, f, v, sm, ex, vn, r, gr, l, d, n] = await Promise.all([db.rpc('beheer_gebruikers'), db.from('scholen').select('*').order('naam'), db.from('app_info').select('contact,ouder,onderhoud,onderhoud_tekst').maybeSingle(), db.from('meldingen').select('*').order('aangemaakt', { ascending: false }).limit(500),
    db.from('schakelaars').select('bereik,doel,functie,stand'), db.from('vakanties').select('*').order('van'), db.from('semesters').select('*').order('start1'), db.from('examenperiodes').select('*').order('van'), db.from('vaknamen').select('*').order('van'), db.from('rapporten').select('*').order('aangemaakt', { ascending: false }),
    db.from('groepen').select('id,naam,soort,eigenaar,aangemaakt,school,klas').order('aangemaakt', { ascending: false }), db.from('groep_leden').select('groep_id,user_id'), db.from('demo_accounts').select('user_id,soort,naam,email,code,aangemaakt,gevuld').order('aangemaakt'),
    db.from('notificaties').select('id,titel,tekst,scherm,aangemaakt,gelezen').eq('soort', 'admin').order('aangemaakt', { ascending: false }).limit(50)]);
  gebruikers = ok(g) || []; scholen = ok(s) || []; info = ok(i) || info; meldingen = ok(m) || []; schakel = lijst(f); vakanties = lijst(v); semesters = lijst(sm); examens = lijst(ex); vakRegels = lijst(vn).filter(x => x.sleutel); rapporten = lijst(r); groepen = lijst(gr); demos = lijst(d); notis = lijst(n);
  leden = lijst(l); ledenTel = {}; for (const x of leden) ledenTel[x.groep_id] = (ledenTel[x.groep_id] || 0) + 1; geladen = true;
}
const demoVan = id => demos.find(d => d.user_id === id), echt = () => gebruikers.filter(g => !demoVan(g.id));
const wieIs = id => gebruikers.find(g => g.id === id), naamVan = g => g?.naam || g?.email?.split('@')[0] || 'Onbekend', schoolVan = id => scholen.find(s => s.id === id);
const opSchool = id => echt().filter(g => g.school === id).length, waar = g => [schoolVan(g?.school)?.naam, g?.klas].filter(Boolean).join(', ') || (g?.niveau ? NIVEAUS[g.niveau] : 'Nog niet ingesteld');
const persoonTegel = (g, m) => tegel(naamVan(g).charAt(0).toUpperCase(), kleurVan(g?.id || '?'), '#fff', m);
const openFouten = () => meldingen.filter(m => m.status === 'open'), openRapporten = () => rapporten.filter(r => r.status === 'open'), wachtScholen = () => scholen.filter(s => s.status === 'wacht');
const voorWie = v => v.bereik === 'iedereen' ? 'Iedereen' : v.bereik === 'niveau' ? NIVEAUS[v.doel] || v.doel : v.bereik === 'gebruiker' ? naamVan(wieIs(v.doel)) : schoolVan(v.doel)?.naam || 'Onbekende school';
// Hoeveel echte mensen bereik je hiermee?
const bereikt = ([b, d]) => b === 'gebruiker' ? 1 : echt().filter(g => b === 'iedereen' || b === 'niveau' && (g.niveau || 'secundair') === d || b === 'school' && g.school === d).length;
async function haalItems(user, s) { const alles = []; for (let van = 0; ; van += 1000) { const x = ok(await db.rpc('beheer_items', { p_user: user, p_soort: s }).range(van, van + 999)) || []; alles.push(...x); if (x.length < 1000) return alles; } }
async function demoFunctie(v) {
  const t = (await db.auth.getSession()).data.session?.access_token; let r, j;
  try { r = await fetch(GRADUS.url + '/functions/v1/demo', { method: 'POST', headers: { apikey: GRADUS.sleutel, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(v) }); j = await r.json(); } catch (_) { throw new Error('Geen verbinding.'); }
  if (!r.ok) throw new Error(j.fout || 'Niet gelukt.'); return j;
}

// ---------- melding onderaan ----------
let toastTijd; // in de bovenste laag, ook boven een open venster
function toast(t, actie, naam) { const z = $('toast'); z.replaceChildren(el('span', '', t), ...(actie ? [knop('', () => { z.hidden = true; actie(); }, naam)] : [])); z.hidden = true; if (z.showPopover) { z.popover = 'manual'; try { z.hidePopover(); } catch (_) {} } void z.offsetWidth; z.hidden = false; try { z.showPopover?.(); } catch (_) {} clearTimeout(toastTijd); toastTijd = setTimeout(() => { z.hidden = true; }, actie ? 7000 : 3800); }
const mis = e => toast('Niet gelukt: ' + e.message);
// Knop met een wachtend rondje, en nooit twee keer tegelijk.
async function bezig(k, werk) { if (k.classList.contains('bezig')) return; k.classList.add('bezig'); k.setAttribute('aria-busy', 'true'); try { return await werk(); } finally { k.classList.remove('bezig'); k.removeAttribute('aria-busy'); } }
// Snelle actie zonder venster: uitvoeren, vernieuwen, en je kan het daarna melden aan wie het aangaat.
const snel = (k, werk, klaar, meld) => bezig(k, async () => { try { await werk(); await laad(); teken(); toast(klaar, meld ? () => stuurVenster(meld) : null, 'Meld het'); } catch (e) { mis(e); } });

// ---------- vensters ----------
function blad(d, { titel, sub, teken: t, kleur, op, inhoud = [], voet = [], groot }) {
  const id = d.id === 'venster' ? 'vtitel' : 'ktitel', h = el('h2', '', titel); h.id = id; h.tabIndex = -1; h.autofocus = true;
  const kop = el('div', 'bk', t, el('div', 'gr', h, sub ? el('p', '', sub) : null), Object.assign(knop('rk', () => d.close(), ikoon('kruis')), { ariaLabel: 'Sluiten' })); if (kleur) kleed(kop, kleur, op || '#16181D');
  d.replaceChildren(kop, el('div', 'bi', ...inhoud), el('div', 'bv', ...voet)); if (!d.open) d.showModal(); return d;
}
const venster = o => blad($('venster'), o), sluit = () => $('venster').close();
for (const id of ['venster', 'kies']) { const d = $(id); let op = false; d.addEventListener('pointerdown', e => { op = e.target === d; }); d.addEventListener('click', e => { if (op && e.target === d) d.close(); op = false; }); }
const bladFout = (t, d = $('venster')) => { d.querySelector('.bfout')?.remove(); if (t) { const p = el('p', 'bfout', t); p.setAttribute('role', 'alert'); d.querySelector('.bv').prepend(p); } };
// Venster met velden. opslaan() mag een tekst teruggeven als er iets ontbreekt.
function formulier({ knopTekst = 'Opslaan', opslaan, klaar = 'Opgeslagen.', meld, extra = [], inhoud, ...o }) {
  const k = el('button', 'kn vol', knopTekst); k.type = 'submit'; k.setAttribute('form', 'vform'); const d = venster({ ...o, inhoud: [], voet: [k, ...extra] }), f = el('form', 'bi', ...inhoud, meld?.node); f.id = 'vform'; f.noValidate = true; d.querySelector('.bi').replaceWith(f);
  f.onsubmit = e => { e.preventDefault(); bladFout(''); bezig(k, async () => { try { const w = await opslaan(); if (typeof w === 'string') return bladFout(w); const n = await meld?.stuur(); sluit(); await laad(); teken(); toast(n ? `${klaar} Gemeld aan ${tel(n, 'persoon', 'mensen')}.` : klaar); } catch (err) { bladFout('Niet gelukt: ' + err.message); } }); };
  return d;
}
function bevestig(titel, tekst, ja, rood = true) {
  return new Promise(klaar => { const d = $('kies'); let r = false; blad(d, { titel, inhoud: [el('p', '', tekst)], voet: [el('div', 'kns', knop('kn s', () => d.close(), 'Annuleer'), knop('kn' + (rood ? ' r' : ''), () => { r = true; d.close(); }, ja))] }); d.addEventListener('close', () => klaar(r), { once: true }); });
}
// Klein menu bij een knop.
let menuNu = null;
function menu(k, acties) {
  menuNu?.sluit(); const m = el('div', 'menu', ...acties.filter(Boolean).map(([naam, doe, o = {}]) => { const b = knop(o.rood ? 'rood' : '', () => { m.sluit(); doe(); }, naam, o.aan ? ikoon('vink') : null); b.setAttribute('role', o.aan === undefined ? 'menuitem' : 'menuitemradio'); if (o.aan !== undefined) b.setAttribute('aria-checked', !!o.aan); return b; })); m.setAttribute('role', 'menu');
  (k.closest('dialog') || document.body).append(m); const r = k.getBoundingClientRect(), b = m.offsetWidth, h = m.offsetHeight; m.style.left = Math.max(10, Math.min(innerWidth - b - 10, r.right - b)) + 'px'; m.style.top = (r.bottom + h + 14 > innerHeight ? Math.max(10, r.top - h - 6) : r.bottom + 6) + 'px'; m.style.transformOrigin = r.bottom + h + 14 > innerHeight ? 'right bottom' : 'right top';
  const weg = e => { if (!m.contains(e.target)) { m.sluit(); if (k.contains(e.target)) { e.preventDefault(); addEventListener('click', x => { if (k.contains(x.target)) { x.stopPropagation(); x.preventDefault(); } }, { capture: true, once: true }); } } };
  const toets = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); m.sluit(); k.focus(); } const l = [...m.children], i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); } };
  const schuif = e => { if (!m.contains(e.target)) m.sluit(); };
  m.sluit = () => { m.remove(); removeEventListener('pointerdown', weg, true); removeEventListener('keydown', toets, true); removeEventListener('scroll', schuif, true); if (menuNu === m) menuNu = null; }; menuNu = m; addEventListener('pointerdown', weg, true); addEventListener('keydown', toets, true); addEventListener('scroll', schuif, true); m.firstChild.focus({ preventScroll: true });
}
const meer = (acties, naam) => { const k = knop('meer', () => menu(k, acties()), ikoon('meer')); k.setAttribute('aria-label', 'Meer acties' + (naam ? ' voor ' + naam : '')); k.setAttribute('aria-haspopup', 'menu'); return k; };

// ---------- velden ----------
const veld = (naam, i) => el(i.matches?.('button,div') ? 'div' : 'label', 'v', el('span', '', naam), i);
function invoer(waarde = '', o = {}, bij) { const { gebied, ...r } = o, i = el(gebied ? 'textarea' : 'input', 'vi'); if (!gebied) i.type = 'text'; Object.assign(i, { autocomplete: 'off', maxLength: 200, ...r }); if (o.label) i.setAttribute('aria-label', o.label); i.value = waarde ?? ''; if (bij) i.addEventListener('input', () => bij(i.value)); return i; }
const datumIn = w => { const i = el('input', 'vi'); i.type = 'date'; i.value = w || ''; return i; };
// Keuze uit een lijst, in een eigen venster met zoeken als de lijst lang is.
function keuze(naam, opties, waarde, bij) {
  const k = knop('vi', () => {
    const d = $('kies'), l = el('div', 'kz'), toon = q => { const s = q.toLowerCase(), z = opties.filter(o => `${o[1]} ${o[2] || ''}`.toLowerCase().includes(s)); l.replaceChildren(...z.slice(0, 80).map(o => { const b = knop('', () => { k.zet(o[0]); d.close(); bij?.(o[0]); }, el('span', 'tk', el('b', '', o[1]), o[2] ? el('span', '', o[2]) : null), ikoon('vink', 'v_')); b.style.paddingLeft = '17px'; b.setAttribute('aria-pressed', o[0] === k.waarde); return b; }), ...(z.length ? [] : [leeg('zoek', 'Niets gevonden')])); };
    toon(''); blad(d, { titel: naam, inhoud: [opties.length > 9 ? zoekVeld('Zoek', '', toon, true) : null, l].filter(Boolean) });
  });
  k.zet = w => { k.waarde = w; const o = opties.find(x => x[0] === w) || opties[0]; k.replaceChildren(el('span', '', o?.[1] || 'Kies'), ikoon('neer')); }; k.zet(waarde); k.setAttribute('aria-haspopup', 'dialog'); return k;
}
function zoekVeld(tekst, waarde, bij, binnen) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: tekst, value: waarde, autocomplete: 'off' }); i.setAttribute('aria-label', tekst); i.oninput = () => bij(i.value); return el('label', 'zk' + (binnen ? ' inzk' : ''), ikoon('zoek'), i); }
function schakelaar(aan, naam, zet) { const s = knop('sw', () => { const n = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', n); zet(n, s); }); s.setAttribute('role', 'switch'); s.setAttribute('aria-checked', !!aan); s.setAttribute('aria-label', naam); return s; }
const chips = (opties, nu, zet, naam) => { const c = el('div', 'ch', ...opties.map(([w, t]) => { const b = knop('', () => zet(w), t); b.setAttribute('aria-pressed', w === nu); return b; })); c.setAttribute('role', 'group'); c.setAttribute('aria-label', naam || 'Filter'); requestAnimationFrame(() => { const a = c.querySelector('[aria-pressed=true]'); if (a && c.scrollWidth > c.clientWidth) c.scrollLeft = a.offsetLeft - 40; }); return c; };
const bereikOpties = (o = {}) => [['iedereen:', 'Iedereen'], ...Object.entries(NIVEAUS).map(([k, t]) => ['niveau:' + k, t]), ...scholen.filter(s => s.status === 'goed').map(s => ['school:' + s.id, s.naam, [NIVEAUS[s.niveau], s.gemeente].filter(Boolean).join(', ')]), ...(o.mensen ? gebruikers.map(g => ['gebruiker:' + g.id, naamVan(g), g.email]) : [])];
const deelBereik = v => { const i = v.indexOf(':'); return [v.slice(0, i), v.slice(i + 1)]; };

// ---------- melden aan leerlingen ----------
async function verstuur(doelen, titel, tekst, scherm) { let n = 0; for (const [b, d] of doelen) n += ok(await db.rpc('beheer_meld', { p_bereik: b, p_doel: d || '', p_titel: titel, p_tekst: tekst || '', p_scherm: scherm || 'vandaag' })) || 0; return n; }
// Bij elke aanpassing kies je zelf of de leerling het te weten komt. doelen, titel en tekst mogen functies zijn: ze worden pas bij het versturen gelezen.
function meldVak({ doelen, titel, tekst = '', scherm, aan = false, sub, enkel }) {
  const lees = x => typeof x === 'function' ? x() : x, t = invoer('', { maxLength: 120 }), x = invoer('', { gebied: true, maxLength: 500, rows: 2 }); let zelfT = false, zelfX = false; t.oninput = () => { zelfT = true; }; x.oninput = () => { zelfX = true; };
  const klap = el('div', 'klap', el('div', '', veld('Titel van de melding', t), veld('Bericht (mag leeg)', x))), vul = () => { if (!zelfT) t.value = lees(titel) || ''; if (!zelfX) x.value = lees(tekst) || ''; };
  const s = schakelaar(aan, 'Stuur een melding', a => { vul(); if (!enkel) klap.classList.toggle('open', a); }); if (aan && !enkel) { vul(); klap.classList.add('open'); }
  return { node: el('div', '', el('div', 'schak', el('span', 'tk', el('b', '', 'Stuur een melding'), sub ? el('span', '', sub) : null), s), enkel ? null : klap), stuur: async () => { if (s.getAttribute('aria-checked') !== 'true') return 0; vul(); const d = lees(doelen); return d?.length && t.value.trim() ? verstuur(d, t.value, x.value, scherm) : 0; } };
}
// Achteraf melden, vanuit de balk onderaan.
function stuurVenster({ doelen, titel, tekst = '', scherm = 'vandaag' }) {
  const t = invoer(titel, { maxLength: 120 }), x = invoer(tekst, { gebied: true, maxLength: 500, rows: 3 }), n = doelen.reduce((a, d) => a + bereikt(d), 0);
  formulier({ titel: 'Melding sturen', sub: `Aan ${doelen.map(([b, d]) => voorWie({ bereik: b, doel: d }).replace('Iedereen', 'iedereen')).join(', ')}`, kleur: 'var(--koraal)', inhoud: [veld('Titel', t), veld('Bericht (mag leeg)', x)], knopTekst: `Verstuur naar ${tel(n, 'persoon', 'mensen')}`, klaar: 'Verstuurd.', opslaan: async () => { if (!t.value.trim()) return 'Vul een titel in.'; await verstuur(doelen, t.value, x.value, scherm); } });
}
document.addEventListener('pointerdown', () => document.documentElement.classList.add('muis'), true);
document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.classList.remove('muis'); }, true);
// Hetzelfde als formulier(), maar vast op het scherm (laptop).
function paneelForm({ knopTekst = 'Opslaan', opslaan, klaar = 'Opgeslagen.', meld, extra = [], inhoud }) {
  const k = el('button', 'kn', knopTekst), fout = el('p', 'bfout'); k.type = 'submit'; fout.hidden = true; fout.setAttribute('role', 'alert'); const f = el('form', 'kform', ...inhoud, meld?.node, fout, el('div', 'rijtje', k, ...extra)); f.noValidate = true; const zeg = t => { fout.hidden = !t; fout.textContent = t || ''; };
  f.onsubmit = e => { e.preventDefault(); zeg(''); bezig(k, async () => { try { const w = await opslaan(); if (typeof w === 'string') return zeg(w); const n = await meld?.stuur(); await laad(); teken(); toast(n ? `${klaar} Gemeld aan ${tel(n, 'persoon', 'mensen')}.` : klaar); } catch (err) { zeg('Niet gelukt: ' + err.message); } }); }; return f;
}
