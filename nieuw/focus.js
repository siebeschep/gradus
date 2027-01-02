// Focus: kiezen waarvoor en hoelang, en daarna één rustig scherm in de kleur van je vak. Het vlak zakt terwijl de tijd verstrijkt.
// Wordt vóór app.js geladen: hier staan enkel functies. De klok zelf staat in extra.js.

// ---------- waarvoor je leert ----------
function focusVoor() {
  const s = keuzeFocus().voor || ''; if (!s) return null;
  return voorKeuzes().find(x => x.sleutel === s) || (s.startsWith('v:') ? { sleutel: s, vak: s.slice(2), titel: '', item_id: '' } : null);
}
// Wat er het eerst aankomt: taken en toetsen, van het gekozen vak of van alles.
function focusTaken(vak) {
  const nu = dag0(new Date()), s = vak && vakSleutel(vak); if (!aan('agenda')) return [];
  return agenda().filter(e => e.soort === 'taak' && !e.klaar && dag0(e.van) >= nu && dag0(e.van) - nu < 45 * 864e5 && (!s || vakSleutel(e.vak) === s)).sort((a, b) => new Date(a.van) - new Date(b.van));
}
const focusWeek = () => {
  const dagen = actieveDagen(), nu = dag0(new Date()), ma = plusDagen(nu, -((nu.getDay() + 6) % 7)), l = Array.from({ length: 7 }, (_, i) => { const d = plusDagen(ma, i); return { d, ja: dagen.has(dagSleutel(d)), nu: +d === +nu }; }), van = dagSleutel(ma), sessies = activiteit.filter(a => a.soort === 'focus' && a.dag >= van);
  return { l, reeks: streak(dagen, dagSleutel(nu)), sec: sessies.reduce((a, x) => a + x.seconden, 0), sessies, vandaag: dagen.has(dagSleutel(nu)) };
};
const focusDuur = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : duurKort(m); };
const focusZin = w => [aan('streak') && w.reeks ? `${w.reeks} ${w.reeks === 1 ? 'dag' : 'dagen'} op rij geleerd` : '', w.sec ? `deze week ${focusDuur(w.sec)}` : ''].filter(Boolean).join(', ');
function focusBlokjes(w) {
  const n = el('div', 'fweek', ...w.l.map((x, i) => el('span', (x.ja ? 'vol' : '') + (x.nu ? ' nu' : ''), el('i', '', x.ja ? teken_('vink') : ''), ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'][i]))); n.setAttribute('role', 'img'); n.setAttribute('aria-label', `Deze week ${w.l.filter(x => x.ja).length} dagen geleerd`); return n;
}

// ---------- het beginscherm ----------
const focusKop = () => { const w = focusWeek(); return { titel: 'Focus', sub: hoofd(focusZin(w)) || 'Deze week 0 min', ...(smal() ? { terug: () => gaNaar('vandaag') } : {}) }; };
function focusScherm() { return [el('div', 'fkolommen', focusBegin(), focusCijfers())]; }
function focusBegin() {
  const t = timer()?.wie === gebruiker?.id ? timer() : null; if (t) return focusLoopt(t);
  const k = keuzeFocus(), begin = focusVoor(), taken = el('div', 'ftaken'); let vak = begin?.vak || '', voor = begin?.sleutel || '';
  const toonTaken = () => {
    const n_ = smal() || innerHeight < 800 ? 2 : 3; let l = focusTaken(vak).slice(0, n_); const gekozen = voor.startsWith('t:') && focusTaken('').find(e => 't:' + e.id === voor); if (gekozen && !l.some(e => e.id === gekozen.id)) l = [gekozen, ...l.slice(0, n_ - 1)];
    taken.hidden = !l.length; taken.replaceChildren(...l.map(e => { const ja = 't:' + e.id === voor, b = knop('ftaak' + (ja ? ' aan' : ''), () => { voor = ja ? (vak ? 'v:' + vak : '') : 't:' + e.id; if (!ja && e.vak) { vak = e.vak; vakken.zet(vak); } zetKeuze({ voor }); toonTaken(); }, vakTegel(e.vak), el('span', 'groei', el('b', 'knip', titelTaak(e)), el('span', 'knip', [kortVak(e.vak), dagTekst(e.van)].filter(Boolean).join(', '))), el('i', 'fkeus', teken_('vink'))); b.setAttribute('aria-pressed', ja); return b; }));
  };
  const vakken = nfVakKeuze(vak, v => { vak = v; voor = v ? 'v:' + v : ''; zetKeuze({ voor }); toonTaken(); }); vakken.querySelector('.nfnaam').textContent = 'Onderwerp'; toonTaken();

  let modus = k.modus, min = k.minuten; const veld = el('input', 'fmin'), zin = el('p', 'fzin'), snel = el('div', 'fsnel'); Object.assign(veld, { type: 'text', inputMode: 'numeric', maxLength: 3, autocomplete: 'off' }); veld.setAttribute('aria-label', 'Aantal minuten');
  const zet = (m, ook = true) => { min = Math.max(1, Math.min(240, Math.round(m) || 25)); zetKeuze({ minuten: min }); if (ook) veld.value = min; veld.style.width = Math.max(1, veld.value.length) * .6 + .06 + 'em'; snel.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === min)); zeg(); };
  const zeg = () => { const eind = new Date(Date.now() + min * 6e4); zin.textContent = modus === 'stopwatch' ? 'De klok telt op tot je zelf stopt.' : modus === 'pomodoro' ? '25 minuten werken, 5 minuten pauze, en opnieuw.' : `Klaar om ${uur(eind)}, daarna 5 minuten pauze.`; };
  const stapK = (n, t, naam) => { const b = knop('fstap', () => zet(n > 0 ? Math.floor(min / 5) * 5 + 5 : Math.max(5, Math.ceil(min / 5) * 5 - 5)), t); b.setAttribute('aria-label', naam); return b; };
  veld.oninput = () => { if (+veld.value >= 1) zet(+veld.value, false); }; veld.onblur = () => zet(+veld.value || min); veld.onfocus = () => veld.select(); veld.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); veld.blur(); } };
  snel.append(...[15, 25, 50, 90].map(m => { const b = knop('', () => zet(m), m + ' min'); b.dataset.m = m; return b; }));
  const eigen = nfKlap(modus === 'vrij', el('div', 'ftijdvak', el('div', 'ftijd', stapK(-1, '−', 'Vijf minuten minder'), el('label', 'fgroot', veld, el('span', '', 'min')), stapK(1, '+', 'Vijf minuten meer')), snel));
  const seg = el('div', 'seg', ...[['vrij', 'Timer'], ['pomodoro', 'Pomodoro'], ['stopwatch', 'Stopwatch']].map(([m, naam]) => { const b = knop('', () => { modus = m; zetKeuze({ modus }); seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); eigen.zet(m === 'vrij'); geluid.hidden = m === 'stopwatch'; zeg(); }, naam); b.setAttribute('aria-pressed', m === modus); return b; }));
  const geluid = nfSchakel('Geluid na afloop', '', !bewaard('gradus-stil'), v => { zetBewaard('gradus-stil', v ? null : true); geluidKlaar(); }); geluid.hidden = modus === 'stopwatch'; zet(min);
  return el('div', 'fbegin', el('div', 'fblok', vakken, taken), el('div', 'nfveld', el('span', 'nfnaam', 'Duur'), seg, eigen), el('div', 'fstartvak', knop('knop fstart', () => startTimer(), ikoon('M8 5l11 7-11 7z'), 'Starten'), zin), geluid);
}
// Loopt er al een timer, dan staat die hier klaar om terug te openen.
function focusLoopt(t) {
  const kl = focusKleur(t), k = knop('floopt', () => focusOpen(), t.fase === 'pauze' ? icoonTegel('klok') : t.voor.vak ? vakTegel(t.voor.vak, false) : icoonTegel('klok'), el('span', 'groei', el('b', 'floopttijd', stopklok(t.duur ? t.duur - verstreken(t) : verstreken(t))), el('span', 'knip', t.sinds ? focusNaam(t) : 'Gepauzeerd')), ikoon('M9 5l7 7-7 7'));
  k.style.background = kl.vlak; k.style.color = kl.op; zegNaam(k, 'open de timer'); return el('div', 'fbegin', k);
}
function focusCijfers() {
  const w = focusWeek(), tel = (l, f) => [...l.reduce((m, a) => m.set(f(a), (m.get(f(a)) || 0) + a.seconden), new Map())].sort((a, b) => b[1] - a[1]), per = tel(w.sessies, a => a.vak || ''), meest = per[0]?.[1] || 1;
  const voor = tel(activiteit.filter(a => a.soort === 'focus' && a.item_id), a => a.vak + '\n' + a.titel).slice(0, 5);
  return el('div', 'fcijfers', aan('streak') ? deel('Deze week', w.reeks ? telTekst(w.reeks, 'dag', 'dagen') + ' op rij' : '', focusBlokjes(w), el('p', 'fuitleg', w.vandaag ? 'Vandaag telt al mee.' : 'Leer 15 minuten of vink een taak af, dan telt vandaag mee.', ' Eén vrije dag per week is toegestaan.')) : null,
    per.length ? deel('Studietijd', focusDuur(w.sec), ...per.map(([v, s]) => { const i = el('i', 'fbalk'); i.style.width = Math.max(4, s / meest * 100) + '%'; const n = el('div', 'ftijdrij', v ? vakTegel(v) : icoonTegel('klok'), el('span', 'groei', el('b', 'knip', v ? kortVak(v) : 'Zonder vak'), el('span', 'fspoor', i)), el('b', '', focusDuur(s))); return v ? vakKleur(n, v) : n; })) : deel('Studietijd', '', el('p', 'glegetekst', 'Nog niets deze week. Start de timer, dan zie je hier per vak hoelang je leerde.')),
    voor.length ? deel('Geleerd voor', '', ...voor.map(([n, s]) => { const [v, titel] = n.split('\n'); return rij_(v ? vakTegel(v) : icoonTegel('klok'), titel || kortVak(v), titel ? kortVak(v) : '', el('b', '', focusDuur(s))); })) : null);
}

// ---------- het volle scherm ----------
const focusMeng = (a, b, deel_) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - deel_) + parseInt(b.slice(i, i + 2), 16) * deel_).toString(16).padStart(2, '0')).join('');
// Het vlak in de kleur van je vak; erboven een donkere tint. Zwarte tekst (op een lichte kleur) krijgt een lichtere tint.
function focusKleur(t) {
  let k = t.fase === 'pauze' ? '#5BE08A' : t.voor.vak ? vakStijl(t.voor.vak).kleur : '#FFC629'; if (!/^#[0-9a-f]{6}$/i.test(k)) k = '#2C3240'; const op = tekstOp(k), licht = op !== INKT;
  return { vlak: k, boven: focusMeng(k, licht ? '#000000' : '#FFFFFF', licht ? .28 : .42), op, blok: !licht ? INKT : '#FFC629', leeg: licht ? 'rgb(255 255 255/.24)' : 'rgb(22 24 29/.16)' };
}
const focusNaam = t => t.fase === 'pauze' ? 'Pauze' : [t.voor.vak ? kortVak(t.voor.vak) : '', t.voor.titel ? hoofd(t.voor.titel) : ''].filter(Boolean).join(', ') || 'Focus';
let focusLaag = null, focusWakker = null, focusTitelAan = false;
const focusTitel = t => { focusTitelAan = !!t; const n = t || paginaNu; if (document.title !== n) document.title = n; };
async function focusLicht(ja) { try { if (ja && !focusWakker) { focusWakker = await navigator.wakeLock?.request('screen'); focusWakker?.addEventListener('release', () => { focusWakker = null; }); } else if (!ja) { focusWakker?.release(); focusWakker = null; } } catch (_) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && focusLaag && timer()?.sinds) focusLicht(true); });

function focusOpen(enkelKlaar) {
  const t = timer(); if (!enkelKlaar && (!t || t.wie !== gebruiker?.id)) return; if (focusLaag) return enkelKlaar || focusVers();
  const d = focusLaag = el('dialog', 'focusvol'), v = el('i', 'fwater'); v.setAttribute('aria-hidden', 'true'); d.append(v, el('div', 'finhoud')); d.setAttribute('aria-label', 'Focus'); document.body.append(d);
  d.addEventListener('cancel', e => { e.preventDefault(); focusDicht(); }); d.addEventListener('keydown', e => { if (e.key === ' ' && !e.target.closest('button') && timer()) { e.preventDefault(); pauzeer(); } });
  if ($('venster').open) $('venster').close(); sluitPop(); d.showModal(); if (!enkelKlaar) { focusVers(); loopTimer(); }
  if (!rustig()) focusGroei(d, v);
}
// Openen in één beweging: de kleur groeit als een cirkel uit de knop, het vlak stijgt erin en de inhoud komt mee omhoog. Alles schuift of schaalt, dan hapert het niet.
let focusGolf = null;
const naGolf = doe => focusGolf ? focusGolf.then(doe) : doe();
function focusGroei(d, v) {
  const s = laatsteTik && performance.now() - laatsteTik.t < 1200 ? laatsteTik : { x: innerWidth / 2, y: innerHeight }, R = Math.hypot(Math.max(s.x, innerWidth - s.x), Math.max(s.y, innerHeight - s.y)) + 8, g = el('i', 'fgolf'), veer = { duration: GEWOON, easing: FOTOVEER, fill: 'backwards' };
  g.setAttribute('aria-hidden', 'true'); g.style.left = s.x - 200 + 'px'; g.style.top = s.y - 200 + 'px'; d.classList.add('golft_'); v.before(g);
  const a = g.animate([{ transform: 'scale(.02)' }, { transform: `scale(${R / 200})` }], { duration: GEWOON, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
  v.animate([{ transform: `translateY(${d.clientHeight}px)` }, { transform: v.style.transform }], { ...veer, delay: SNEL });
  [...d.querySelector('.finhoud').children].forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { ...veer, delay: SNEL + i * 40 }));
  // De balk bij de klok verandert als de cirkel daar aankomt.
  const rand = nfRand; nfRand = null; balkKleur(); setTimeout(() => { if (focusLaag === d) { nfRand = rand; balkKleur(); } }, GEWOON * (.15 + .5 * Math.hypot(s.x - innerWidth / 2, s.y) / R));
  focusGolf = new Promise(klaar => { const af = () => { if (!g.isConnected) return; d.style.transition = 'none'; d.classList.remove('golft_'); void d.offsetWidth; d.style.transition = ''; g.remove(); focusGolf = null; klaar(); }; a.onfinish = af; setTimeout(af, GEWOON + 200); });
}
function focusKleed(kl) { const s = focusLaag.style; s.setProperty('--fv', kl.vlak); s.setProperty('--fb', kl.boven); s.setProperty('--fo', kl.op); s.setProperty('--fk', kl.blok); s.setProperty('--fl', kl.leeg); nfRand = smal() ? kl.boven : null; balkKleur(); }
const focusKopje = (tegel, naam, sub, weg, wegNaam) => { const x = knop('fweg', weg, ikoon(wegNaam === 'Sluiten' ? 'M6 6l12 12M18 6L6 18' : 'M6 9l6 6 6-6')); x.setAttribute('aria-label', wegNaam); if (muis()) x.dataset.tip = wegNaam; return el('header', 'fkop', tegel, el('span', 'groei', el('b', 'knip', naam), sub ? el('span', 'knip', sub) : null), x); };
const focusTegel = t => { const n = t.fase === 'pauze' || !t.voor.vak ? el('span', 'vt', teken_('klok')) : vakTegel(t.voor.vak, false); n.classList.add('ftegel'); return n; };
function focusVers() {
  const t = timer(), d = focusLaag; if (!d || !t) return; focusKleed(focusKleur(t)); focusLicht(!!t.sinds); d.classList.toggle('stil__', !t.sinds); d.classList.remove('klaar__');
  const w = focusWeek(), pauze = t.fase === 'pauze', m = Math.round(t.duur / 60), knoppen = el('div', 'fknoppen', knop('fknop wit', pauzeer, t.sinds ? 'Pauze' : 'Verder'), knop('fknop zwart', () => stopTimer(), pauze ? 'Verder werken' : 'Klaar'));
  if (pauze) { knoppen.replaceChildren(knop('fknop wit', () => { stopTimer().then(() => startTimer('werk')); }, 'Verder werken')); knoppen.classList.add('een_'); }
  d.lastChild.replaceChildren(focusKopje(focusTegel(t), pauze ? 'Pauze' : t.voor.vak ? kortVak(t.voor.vak) : 'Focus', pauze ? 'Neem even afstand van je werk' : t.voor.titel ? hoofd(t.voor.titel) : '', focusDicht, 'Verkleinen, de tijd loopt door'),
    el('div', 'fmidden', el('time', 'fklok'), el('span', 'fvan', !t.sinds ? 'Gepauzeerd' : pauze ? `van ${m} minuten` : t.duur ? `van ${m} minuten, dan 5 min pauze` : 'De klok telt op tot je stopt')),
    el('div', 'fonder', !pauze && aan('streak') ? focusBlokjes(w) : null, !pauze && focusZin(w) ? el('b', 'fweekzin', hoofd(focusZin(w))) : null, knoppen));
  const nu = verstreken(t); focusTik(t, nu, stopklok(t.duur ? t.duur - nu : nu), true);
}
function focusTik(t, nu, tekst, meteen) {
  focusTitel(`${tekst} ${t.fase === 'pauze' ? 'Pauze' : t.voor.vak ? kortVak(t.voor.vak) : 'Focus'}`); const op = document.querySelector('.floopttijd'); if (op) op.textContent = tekst; const d = focusLaag; if (!d || d.classList.contains('klaar__')) return;
  const n = d.querySelector('.fklok'), v = d.querySelector('.fwater'); if (!n) return; if (n.textContent !== tekst) { n.textContent = tekst; n.classList.toggle('lang_', tekst.length > 5); }
  // Hoeveel tijd er nog is, zo hoog staat het vlak. Een stopwatch vult het scherm rustig in een uur.
  const p = t.duur ? Math.max(0, 1 - nu / t.duur) : Math.min(1, nu / 3600); if (meteen) v.style.transition = 'none'; const h = d.clientHeight, top_ = (d.querySelector('.fkop')?.getBoundingClientRect().bottom || 80) + 16; v.style.transform = `translateY(${Math.round((top_ + (1 - p) * (h * .94 - top_)) * 10) / 10}px)`; // nooit door de titel if (meteen) { void v.offsetWidth; v.style.transition = ''; }
}
// De tijd is om, of je tikte op Klaar: wat je deed, en wat er nu kan.
function focusKlaar(t, sec) {
  if (!focusLaag) focusOpen(true); const d = focusLaag, pauze = t.fase === 'pauze', w = focusWeek(); if (!d) return; loopTimer(); focusLicht(false); d.classList.add('klaar__'); d.classList.remove('stil__'); navigator.vibrate?.([12, 60, 12]);
  focusKleed(focusKleur(pauze ? { ...t, fase: 'werk' } : t)); d.querySelector('.fwater').style.transform = 'translateY(0)';
  const taak = !pauze && t.voor.item_id && zichtbareAgenda().find(e => String(e.id) === String(t.voor.item_id)), toets = taak && (soortTaak(taak) === 'Toets' || taak.soort !== 'taak'), g = toets ? geleerdMin(taak) : 0, doel_ = toets ? leerDoel(taak) : 0, balk = el('i', '');
  if (toets) balk.style.width = Math.min(100, g / doel_ * 100) + '%';
  const af = taak && !toets && !taak.klaar ? knop('fknop zwart', () => { focusDicht(); doe(() => zetKlaar(taak)); }, 'Taak afgewerkt') : null;
  d.lastChild.replaceChildren(focusKopje(focusTegel(pauze ? { ...t, fase: 'werk' } : t), pauze ? 'De pauze is voorbij' : t.voor.vak ? kortVak(t.voor.vak) : 'Focus', !pauze && t.voor.titel ? hoofd(t.voor.titel) : '', focusDicht, 'Sluiten'),
    el('div', 'fmidden', el('h2', 'fgoed', pauze ? 'Nog een ronde starten?' : 'Sessie voltooid'), el('span', 'fvan', pauze ? 'Je kan weer verder werken.' : `Je leerde ${focusDuur(sec)}.`), toets && doel_ ? el('div', 'fdoel', el('span', '', balk), el('b', '', g >= doel_ ? 'Je leerde genoeg voor deze toets.' : `${duurKort(g)} van ${duurKort(doel_)} geleerd voor deze toets`)) : null),
    el('div', 'fonder', !pauze && aan('streak') ? focusBlokjes(w) : null, !pauze && focusZin(w) ? el('b', 'fweekzin', hoofd(focusZin(w))) : null, el('div', 'fknoppen', pauze ? knop('fknop wit', () => startTimer('werk'), 'Volgende ronde') : t.modus === 'stopwatch' ? knop('fknop wit', () => startTimer('werk'), 'Opnieuw starten') : knop('fknop wit', () => startTimer('pauze'), '5 min pauze'), af || knop('fknop zwart', () => focusDicht(), 'Klaar'))));
  if (!rustig()) [...d.lastChild.children].slice(1).forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, delay: i * 80, easing: FOTOVEER, fill: 'backwards' }));
}
function focusDicht() {
  const d = focusLaag; if (!d) return; focusLaag = null; focusLicht(false); nfRand = null; balkKleur(); const weg = () => { if (!d.isConnected) return; d.close(); d.remove(); randWas = null; balkKleur(); }; if (geladen) teken(); if (rustig()) return weg();
  d.style.pointerEvents = 'none'; d.animate([{ transform: 'none', borderRadius: '0' }, { transform: 'translateY(100%)', borderRadius: '32px' }], { duration: GEWOON, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' }).onfinish = weg; setTimeout(weg, 600);
}
