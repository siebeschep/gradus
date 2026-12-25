// Studieplanner: zelf slepen naar je week, de lengte kiezen, leren in delen, en opvangen wat je oversloeg.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.
// In je instellingen: leerblokken { id, t: toets, van, min, d: deel, af }, leerdoel { toets: minuten }, leerdelen { toets: [{ id, naam, min }] }.

// ---------- gegevens ----------
const leerPlan = () => ({ weekend: true, laat: true, pauze: true, ...inst.leerplan });
const duurKort = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} u${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const leerDelen = t => inst.leerdelen?.[t.id] || [];
const leerDoel = t => leerDelen(t).length ? leerDelen(t).reduce((a, d) => a + d.min, 0) : inst.leerdoel?.[t.id] || (t.soort === 'taak' ? 60 : 180);
// Op een leerblok staat waarvoor je leert, niet het vak: het vak zie je al aan de kleur en het teken.
const leerNaam = l => [titelTaak(l.taak), deelNaam(l)].filter(Boolean).join(', ');
const deelNaam = l => l.d ? leerDelen(l.taak).find(d => d.id === l.d)?.naam || '' : '';
let leerCache = null;
function leerBlokken() {
  if (!Array.isArray(inst.leerblokken) || !inst.leerblokken.length || !kanLeren()) return [];
  if (leerCache?.bron === inst.leerblokken && leerCache.rijen === rijen && Date.now() - leerCache.t < 200) return leerCache.uit;
  const per = new Map(zichtbareAgenda().map(e => [e.id, e])), uit = inst.leerblokken.map(l => ({ ...l, taak: per.get(l.t) })).filter(l => l.taak && !l.taak.klaar).sort((a, b) => a.van.localeCompare(b.van));
  leerCache = { bron: inst.leerblokken, rijen, t: Date.now(), uit }; return uit;
}
// Toetsen en examens die nog komen, eerst wat het dichtst is.
const leerTaken = () => perTik('lt', leerTakenVers).slice();
function leerTakenVers() {
  const nu = new Date(), exp = aan('examens') ? examenPeriodes() : [], gezien = new Set();
  return zichtbareAgenda().filter(e => { const x = alsExamen(e, exp); if (!(x || e.soort === 'taak' && soortTaak(e) === 'Toets') || e.klaar || e.groepTaak || new Date(e.van) <= nu || new Date(e.van) - nu > 45 * 864e5) return false; const s = x ? 'x' + e.vak : e.id; if (gezien.has(s)) return false; gezien.add(s); return true; });
}
// Een blok is gedaan als je die dag de timer liep voor die toets, of als je het zelf aanduidde.
const sessieOp = (id, van) => activiteit.some(a => a.soort === 'focus' && a.item_id === id && a.dag === dagSleutel(van));
const eindBlok = l => +new Date(l.van) + l.min * 6e4;
const blokStaat = l => l.af || sessieOp(l.t, l.van) ? 'gedaan' : eindBlok(l) < Date.now() ? 'gemist' : 'komt';
const geleerdMin = t => Math.round(geleerdVoor(t.id) / 60) + leerBlokken().filter(l => l.t === t.id && l.af && !sessieOp(l.t, l.van)).reduce((a, l) => a + l.min, 0);
const geplandVoor = id => leerBlokken().filter(l => l.t === id && blokStaat(l) === 'komt').reduce((a, l) => a + l.min, 0);
const gemisteBlokken = () => leerBlokken().filter(l => blokStaat(l) === 'gemist' && new Date(l.taak.van) > new Date() && dag0(new Date()) - dag0(l.van) <= 7 * 864e5);
// Wat moet er nog in je week: per deel, of alles samen.
function nogStukken(t) {
  const mijn = leerBlokken().filter(l => l.t === t.id && blokStaat(l) !== 'gemist'), d = leerDelen(t);
  return (d.length ? d.map(x => ({ d: x.id, rest: x.min - mijn.filter(l => l.d === x.id).reduce((a, l) => a + l.min, 0) })) : [{ rest: leerDoel(t) - geleerdMin(t) - geplandVoor(t.id) }]).filter(x => x.rest >= 5);
}
const nogPlannen = t => nogStukken(t).reduce((a, x) => a + x.rest, 0);

// ---------- bewaren ----------
// Staat een toets open in een venster, dan verandert het stuk over leren daar mee.
let leerVers = null; const versLeer = () => { const b = document.activeElement?.dataset?.blijf; leerVers?.(); if (b && $('venster').open) $('venster').querySelector(`[data-blijf="${CSS.escape(b)}"]`)?.focus({ preventScroll: true }); };
let leerTijd = null; const leerWacht = new Set();
function bewaarStraks(...velden) {
  velden.forEach(v => leerWacht.add(v)); clearTimeout(leerTijd);
  leerTijd = setTimeout(() => { const w = Object.fromEntries([...leerWacht].map(v => [v, inst[v]])); leerWacht.clear(); bewaarInst(w).catch(e => meldFout('Niet bewaard: ' + e.message)); }, 450);
}
function zetBlokken(l, tekst) {
  const grens = plusDagen(new Date(), -30).toISOString(), was = inst.leerblokken || [];
  inst.leerblokken = l.filter(b => b.van > grens).map(({ id, t, van, min, d, af }) => ({ id, t, van, min, ...(d ? { d } : {}), ...(af ? { af } : {}) }));
  teken(); versLeer(); bewaarStraks('leerblokken'); if (tekst) toast(tekst, () => zetBlokken(was));
}
const wijzigBlok = (id, w, tekst) => zetBlokken(inst.leerblokken.map(l => l.id === id ? { ...l, ...w } : l), tekst);
const weg_ = l => zetBlokken(inst.leerblokken.filter(x => x.id !== l.id), 'Leerblok weggehaald.');
function zetDelen(t, l) { const w = { ...inst.leerdelen }; if (l.length) w[t.id] = l; else delete w[t.id]; inst.leerdelen = w; leerCache = null; teken(); bewaarStraks('leerdelen'); }
function zetDoel(t, m) { inst.leerdoel = { ...inst.leerdoel, [t.id]: Math.max(15, Math.min(1200, m)) }; teken(); versLeer(); bewaarStraks('leerdoel'); }

// ---------- een vrij moment zoeken ----------
const bezetOp = (d, zonder) => { const x = dagInhoud(d); return [...x.blokken.filter(b => !(b.leer && b.leer.id === zonder)).map(b => ({ van: b.van, tot: b.tot, b }))]; };
// Wanneer is de school uit op die dag? 0 = geen lessen.
const schoolUit = blokken => Math.max(0, ...blokken.filter(schoolBlok_).map(b => b.tot));
// Eerste vrije moment op een dag: drie kwartier na je laatste les, en 's middags pas na het eten.
function vrijMoment(d, min, extra = [], zonder = null) {
  const p = leerPlan(), dag = new Date(d).getDay(), we = dag === 0 || dag === 6; if (we && !p.weekend) return null;
  const vrij = we || !!vrijOp(d), marge = p.pauze ? 10 : 0, bezet = [...bezetOp(d, zonder), ...extra], uitles = schoolUit(bezet.filter(x => x.b).map(x => x.b)), eind = p.laat ? 21 * 60 : 22 * 60;
  let m = uitles ? Math.max(13 * 60, Math.ceil((uitles + 45) / 15) * 15) : vrij ? 14 * 60 : 16 * 60; if (isVandaag(d)) m = Math.max(m, Math.ceil((nuMin() + 10) / 15) * 15);
  for (; m + min <= eind; m += 15) if (!bezet.some(x => m < x.tot + marge && m + min > x.van - marge)) return m;
  return null;
}
const opDagTekst = d => (inDagen(d) < 2 ? '' : 'op ') + dagTekst(d);
const opUur = (d, m) => { const x = dag0(d); x.setHours(0, m, 0, 0); return x.toISOString(); };
// Verdeelt het leren over de dagen ervoor: korte blokken, gespreid, nooit over iets anders heen.
function maakPlan(taken) {
  const nieuw_ = [], last = new Map(), nu = dag0(new Date()); let tekort = 0;
  for (const l of leerBlokken()) { const k = dagSleutel(l.van); last.set(k, (last.get(k) || 0) + l.min); }
  for (const t of taken) {
    const dagen = [], eigen = new Set(leerBlokken().filter(l => l.t === t.id).map(l => dagSleutel(l.van))); for (let d = new Date(nu); d < dag0(t.van) && dagen.length < 45; d = plusDagen(d, 1)) dagen.push(new Date(d));
    if (dagen.length > 7) dagen.splice(0, dagen.length - 7); // niet te vroeg beginnen
    for (const st of nogStukken(t)) for (let rest = st.rest; rest >= 5;) {
      const min = rest <= 55 ? Math.max(15, Math.ceil(rest / 5) * 5) : 40;
      const kies = dagen.map(d => { const k = dagSleutel(d), m = vrijMoment(d, min, nieuw_.filter(l => dagSleutel(l.van) === k).map(l => ({ van: minuten(l.van), tot: minuten(l.van) + l.min }))); return m === null ? null : { d, k, m, w: (eigen.has(k) ? 1000 : 0) + (last.get(k) || 0) }; }).filter(Boolean).sort((a, b) => a.w - b.w || a.d - b.d)[0];
      if (!kies || (last.get(kies.k) || 0) >= 180) { tekort += rest; break; }
      nieuw_.push({ id: crypto.randomUUID(), t: t.id, van: opUur(kies.d, kies.m), min, d: st.d }); eigen.add(kies.k); last.set(kies.k, (last.get(kies.k) || 0) + min); rest -= min;
    }
  }
  return { nieuw: nieuw_, tekort };
}
function planLeren(taken) {
  const { nieuw: n, tekort } = maakPlan(taken); if (!n.length) { teken(); return toast(tekort ? 'Geen vrije plaats gevonden. Verplaats iets of laat het weekend toe.' : 'Hiervoor staat al genoeg in je week.'); }
  zetBlokken([...(inst.leerblokken || []), ...n], telTekst(n.length, 'leerblok', 'leerblokken') + ' gezet' + (tekort ? ', niet alles paste.' : '.'));
}
// Overgeslagen: naar het eerstvolgende vrije moment voor de toets.
function herplan(l) {
  for (let d = dag0(new Date()), i = 0; i < 14 && d <= dag0(l.taak.van); d = plusDagen(d, 1), i++) { const m = vrijMoment(d, l.min, [], l.id); if (m === null || +new Date(opUur(d, m)) + l.min * 6e4 > +new Date(l.taak.van)) continue; const van = opUur(d, m); return wijzigBlok(l.id, { van }, `Verplaatst naar ${dagTekst(van)} ${uur(van)}.`); }
  toast('Geen vrij moment meer voor de toets. Kies zelf een uur.');
}
const startBlok = l => leerNu(l.taak, l.min);
const leerActies = l => { const s = blokStaat(l); return [s !== 'gedaan' && !timer() && ['Nu leren', () => startBlok(l)], s === 'gemist' && ['Ander moment zoeken', () => herplan(l)], ['Dag of uur aanpassen', () => inplanVenster(l.taak, l)], s === 'gemist' && ['Toch gedaan', () => wijzigBlok(l.id, { af: true }, 'Aangeduid als gedaan.')], l.af && ['Toch niet gedaan', () => wijzigBlok(l.id, { af: false })], ['De toets bekijken', () => detailItem(l.taak)], ['Weghalen', () => weg_(l), true]]; };
function leerMenu(l) { const n = [...document.querySelectorAll('#scherm [data-open]')].find(x => x.dataset.open === 'a' + l.id); openBlokPop(l, n); }

// ---------- kleine bouwstenen ----------
// − 40 min + : de knoppen tellen per stap, met een duidelijke waarde ertussen.
function stapper(waarde, stap, { min = 10, max = 240, naam = 'Hoelang', blijf = '' } = {}, zet) {
  let w = waarde; const toon = el('b', 'stapwaarde', duurKort(w)); toon.setAttribute('aria-live', 'polite');
  const k = (n, t, u) => { const b = knop('stapje', () => { const v = Math.max(min, Math.min(max, n > 0 ? Math.floor(w / stap) * stap + stap : Math.ceil(w / stap) * stap - stap)); if (v === w) return; w = v; toon.textContent = duurKort(w); zet(w); }, t); b.setAttribute('aria-label', `${naam}: ${u}`); if (blijf) b.dataset.blijf = blijf + n; return b; };
  const n = el('span', 'stapper', k(-1, '−', 'korter'), toon, k(1, '+', 'langer')); n.zet = v => { w = v; toon.textContent = duurKort(v); }; return n;
}
const blokTijd = l => `${uur(l.van)} tot ${uur(new Date(eindBlok(l)))}`;
const leerZin = t => { if (dag0(t.van) <= dag0(new Date())) return t.soort === 'taak' ? 'De toets is vandaag' : 'Het examen is vandaag'; const n = nogPlannen(t); return n >= 5 ? `Nog ${duurKort(n)} in te plannen` : geleerdMin(t) >= leerDoel(t) ? 'Klaar met leren' : 'Alles staat in je week'; };
const leerBalk = t => { const d = leerDoel(t), g = geleerdMin(t), p = geplandVoor(t.id), i = (k, w) => { const n = el('i', k); n.style.width = Math.min(100, w / d * 100) + '%'; return n; }; return el('span', 'leerbalk', i('plan', g + p), i('', g)); };
const leerTelling = t => `${duurKort(geleerdMin(t))} geleerd, ${duurKort(geplandVoor(t.id))} ingepland`;
// Hoeveel leren: één tijd, of delen met elk hun tijd.
function leerKeuze(t, sleepbaar) {
  const d = leerDelen(t), nog = new Map(nogStukken(t).map(x => [x.d, x.rest]));
  if (!d.length) return [el('div', 'leertijd', el('span', 'groei', 'Leertijd'), stapper(leerDoel(t), 15, { min: 15, max: 1200, naam: 'Leertijd', blijf: 'doel' + t.id }, m => zetDoel(t, m))), knop('leersplits', () => deelVenster(t), 'Splits in delen, bv. per hoofdstuk')];
  return [el('div', 'leerdelen', ...d.map(x => { const rest = nog.get(x.id) || 0, k = el('button', 'leerdeel' + (rest < 5 ? ' ok' : ''), el('span', 'groei', x.naam), el('span', '', rest < 5 ? 'ingepland' : duurKort(rest)), rest < 5 ? teken_('vink') : ikoon(sleepbaar ? 'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1' : TEKEN.pijl));
    k.type = 'button'; k.setAttribute('aria-label', `${x.naam}, ${duurKort(x.min)}, ${rest < 5 ? 'ingepland' : 'nog ' + duurKort(rest) + ' in te plannen'}. Klik om aan te passen`);
    if (sleepbaar) sleepLeer(k, () => ({ t: t.id, taak: t, d: x.id, min: rest >= 5 ? rest : x.min }), () => deelVenster(t, x)); else k.onclick = () => deelVenster(t, x); return k; })), knop('leersplits', () => deelVenster(t), '+ Deel')];
}
function deelVenster(t, x) {
  const d = $('venster'), was = d.open, naam = el('input'), l = leerDelen(t); let min = x?.min || 30; Object.assign(naam, { type: 'text', required: true, maxLength: 60, value: x?.naam || '', placeholder: 'Bv. hoofdstuk 1' });
  const terug = () => { d.close(); if (was && !(scherm === 'agenda' && beeld() === 'planner')) detailItem(t); }, tips = x ? [] : ['Hoofdstuk ' + (l.length + 1), 'Theorie', 'Oefeningen', 'Woordjes', 'Herhalen'].filter(n => !l.some(q => q.naam === n));
  const f = el('form', 'inplan', el('h3', '', x ? 'Deel aanpassen' : 'Nieuw deel'), el('p', 'mut', [vakKaal(t.vak), titelTaak(t)].filter(Boolean).join(', ')), el('label', '', 'Wat ga je leren?', naam), tips.length ? el('div', 'tipjes', ...tips.map(n => knop('', () => { naam.value = n; }, n))) : null, el('div', 'veldgroep rij_', el('b', '', 'Hoelang?'), stapper(min, 5, { min: 10, max: 300 }, m => { min = m; })),
    el('div', 'knoppen', Object.assign(knop('knop', null, x ? 'Bewaar' : 'Voeg toe'), { type: 'submit' }), knop('knop stil', terug, 'Annuleer'), x ? knop('knop stil rood', () => { zetDelen(t, l.filter(q => q.id !== x.id)); terug(); }, 'Verwijder') : null));
  f.querySelector('h3').id = 'vtitel';
  f.onsubmit = e => { e.preventDefault(); const n = naam.value.trim(); if (!n) return; zetDelen(t, x ? l.map(q => q.id === x.id ? { ...q, naam: n, min } : q) : [...l, { id: crypto.randomUUID().slice(0, 8), naam: n, min }]); terug(); };
  d.replaceChildren(f); toonDialoog(d);
}
// Leren bij de details van een toets, op gsm en laptop.
function leerDeel(t) {
  const komt = leerBlokken().filter(l => l.t === t.id && blokStaat(l) !== 'gedaan' && (blokStaat(l) === 'komt' || new Date(t.van) > new Date()));
  const n = detailDeel('Leren', '', el('div', 'leervak', el('b', 'leerzin', leerZin(t)), leerBalk(t), el('span', 'leertel', leerTelling(t)), ...leerKeuze(t, false)),
    ...komt.slice(0, 5).map(l => { const m = blokStaat(l) === 'gemist'; return rij_(icoonTegel(m ? 'alarm' : 'klok'), `${hoofd(dagTekst(l.van))} ${blokTijd(l)}`, m ? 'Niet gedaan' : deelNaam(l) || 'Ingepland', meerKnop(() => leerActies(l), 'dit leerblok')); }),
    el('div', 'knoppen', knop('knop', () => inplanVenster(t), 'Inplannen'), knop('knop stil', () => leerNu(t), 'Nu leren')));
  leerVers = () => { if (n.isConnected && n.closest('dialog')) n.replaceWith(leerDeel(t)); }; return n;
}

// ---------- één blok zetten of verplaatsen met een venster ----------
function inplanVenster(t, blok) {
  sluitPop(); const d = $('venster'), nu = dag0(new Date()), dagen = []; for (let x = new Date(nu); x <= dag0(t.van) && dagen.length < 10; x = plusDagen(x, 1)) dagen.push(new Date(x));
  const stuk = nogStukken(t)[0], delen = leerDelen(t); let deel_ = blok ? blok.d : stuk?.d || delen[0]?.id, min = blok?.min || Math.min(60, Math.max(15, stuk?.rest || 40)), dag = blok && new Date(blok.van) >= nu ? dag0(blok.van) : dagen.find(x => vrijMoment(x, min) !== null) || dagen[0], zelf = !!blok && blokStaat(blok) !== 'gemist';
  const tijd = el('input'); tijd.type = 'time'; tijd.required = true; tijd.step = 300; tijd.oninput = () => { zelf = true; stel(); };
  const stelTijd = () => { if (!zelf) tijd.value = klok(vrijMoment(dag, min, [], blok?.id) ?? 17 * 60); }; tijd.value = blok ? klok(minuten(blok.van)) : ''; stelTijd();
  const dagRij = el('div', 'kiesrij'), deelRij = el('div', 'tipjes'), zegt = el('p', 'inplanzin'), snel = el('div', 'tipjes'), st = stapper(min, 5, { naam: 'Lengte' }, m => { min = m; stelTijd(); stel(); }); zegt.setAttribute('role', 'status');
  const m0 = () => { const [u, m] = tijd.value.split(':').map(Number); return u * 60 + m; }, chip = (naam, aan_, f) => { const k = knop('', f, naam); k.setAttribute('aria-pressed', aan_); return k; };
  function stel() {
    dagRij.replaceChildren(...dagen.map(x => { const k = knop('dagkies' + (+x === +dag ? ' aan' : ''), () => { dag = x; stelTijd(); stel(); }, el('span', '', x.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', x.getDate())); k.setAttribute('aria-pressed', +x === +dag); k.setAttribute('aria-label', volDatum(x)); return k; }));
    snel.replaceChildren(...[25, 40, 60, 90].map(n => chip(duurKort(n), n === min, () => { min = n; st.zet(n); stelTijd(); stel(); })));
    deelRij.replaceChildren(...delen.map(x => chip(x.naam, x.id === deel_, () => { deel_ = x.id; stel(); })));
    const b = tijd.value ? bezetOp(dag, blok?.id).find(x => m0() < x.tot && m0() + min > x.van) : null; zegt.classList.toggle('let', !!b); zegt.textContent = !tijd.value ? '' : b ? `Dan heb je al iets: ${blokNaam(b.b)}.` : `${hoofd(dagTekst(dag))} van ${tijd.value} tot ${klok((m0() + min) % 1440)}. Op dat moment staat het klaar op Vandaag, met een startknop.`;
  }
  stel();
  const f = el('form', 'inplan', el('h3', '', blok ? 'Leerblok aanpassen' : 'Leren inplannen'), el('p', 'mut', [vakKaal(t.vak), titelTaak(t), dagTekst(t.van)].filter(Boolean).join(', ')), delen.length ? el('div', 'veldgroep', el('b', '', 'Welk deel?'), deelRij) : null, el('div', 'veldgroep', el('b', '', 'Welke dag?'), dagRij), el('div', 'veldgroep', el('div', 'rij_', el('b', '', 'Hoelang?'), st), snel), el('label', '', 'Om hoe laat?', tijd), zegt, el('div', 'knoppen', Object.assign(knop('knop', null, blok ? 'Bewaar' : 'Zet in mijn week'), { type: 'submit' }), knop('knop stil', () => d.close(), 'Annuleer')));
  f.querySelector('h3').id = 'vtitel';
  f.onsubmit = e => { e.preventDefault(); const van = opUur(dag, m0()); if (+new Date(van) + min * 6e4 < Date.now()) { zegt.classList.add('let'); zegt.textContent = 'Dat uur is al voorbij. Kies een later moment.'; return schud(tijd); } d.close(); zetBlokken([...(inst.leerblokken || []).filter(x => x.id !== blok?.id), { id: blok?.id || crypto.randomUUID(), t: t.id, van, min, d: deel_ }], `Leren ${opDagTekst(van)} om ${uur(van)}.`); };
  d.replaceChildren(f); toonDialoog(d);
}

// ---------- blok aantikken: alles over dit blok op één plek ----------
function openBlokPop(l, n) {
  if (!n) return inplanVenster(l.taak, l);
  const s = blokStaat(l), t = l.taak, delen = leerDelen(t), tot = el('span', 'tottijd', 'tot ' + uur(new Date(eindBlok(l))));
  const tijd = el('input'); tijd.type = 'time'; tijd.step = 300; tijd.value = klok(minuten(l.van)); tijd.setAttribute('aria-label', 'Begint om');
  const pas = w => { Object.assign(l, w); wijzigBlok(l.id, w); tot.textContent = 'tot ' + uur(new Date(eindBlok(l))); };
  tijd.onchange = () => { if (!tijd.value) return; const [u, m] = tijd.value.split(':').map(Number); pas({ van: opUur(l.van, u * 60 + m) }); };
  const doe_ = f => () => { sluitPop(); f(); }, zin = s === 'gedaan' ? 'Gedaan, goed bezig.' : s === 'gemist' ? 'Dit moment is voorbij en je hebt niet geleerd.' : '';
  const inhoud = el('div', 'blokpop', el('div', 'blokkop', vakTegel(t.vak || t.naam), el('div', 'groei', el('b', '', leerNaam(l)), el('span', '', [vakKaal(t.vak), dagTekst(t.van)].filter(Boolean).join(', ')))), zin ? el('p', 'blokzin', zin) : null,
    s === 'gedaan' ? null : s === 'gemist' ? null : el('div', 'bloktijd', el('b', '', hoofd(dagTekst(l.van))), tijd, tot), s !== 'komt' ? null : el('div', 'rij_', el('b', '', 'Hoelang?'), stapper(l.min, 5, { naam: 'Lengte' }, m => pas({ min: m }))),
    s === 'komt' && delen.length ? el('div', 'tipjes', ...delen.map(x => { const k = knop('', () => { [...k.parentElement.children].forEach(q => q.setAttribute('aria-pressed', q === k)); pas({ d: x.id }); }, x.naam); k.setAttribute('aria-pressed', x.id === l.d); return k; })) : null,
    el('div', 'knoppen', s === 'gemist' ? knop('knop', doe_(() => herplan(l)), 'Ander moment zoeken') : s === 'komt' ? knop('knop', doe_(() => startBlok(l)), 'Nu leren') : null, s === 'gemist' ? knop('knop stil', doe_(() => wijzigBlok(l.id, { af: true }, 'Aangeduid als gedaan.')), 'Toch gedaan') : null, knop('knop stil', doe_(() => weg_(l)), 'Weghalen')));
  openPop(inhoud, n.getBoundingClientRect(), { klas: 'blokvak', van: n });
}

// ---------- het scherm ----------
let leerOpen;
function leerKaart(t) {
  const open = leerOpen === t.id, naam = kortVak(t.vak) || titelTaak(t), k = el('div', 'leerkaart' + (open ? ' open' : '') + (nogPlannen(t) < 5 ? ' ok' : ''));
  const greep = el('button', 'leergreep', vakTegel(t.vak || t.naam, false), el('span', 'groei', el('b', '', naam), el('span', '', [t.vak && (t.soort === 'taak' ? titelTaak(t) : 'Examen'), dagTekst(t.van)].filter(Boolean).join(', '))), ikoon('M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1'));
  greep.type = 'button'; greep.dataset.blijf = 'kaart' + t.id; greep.setAttribute('aria-expanded', open); greep.setAttribute('aria-label', `${naam}, ${leerZin(t)}`);
  sleepLeer(greep, () => { const s = nogStukken(t)[0]; return { t: t.id, taak: t, d: s?.d || leerDelen(t)[0]?.id, min: s ? (s.d ? s.rest : Math.min(60, Math.max(15, s.rest <= 60 ? s.rest : 40))) : 40 }; }, () => { leerOpen = open ? null : t.id; teken(); });
  k.append(greep, el('div', 'leerstand', el('b', '', leerZin(t)), leerBalk(t)));
  if (open) k.append(el('div', 'leermeer', el('span', 'leertel', leerTelling(t)), ...leerKeuze(t, true), knop('leerin', () => inplanVenster(t), 'Kies een dag en uur')));
  return vakKleur(k, t.vak || t.naam);
}
// Wat je met heel de planner kan doen, staat in de kop. Zo blijft de week eronder vrij.
function plannerKnoppen() {
  const teDoen = leerTaken().filter(t => dag0(t.van) > dag0(new Date())), nog = teDoen.reduce((a, t) => a + nogPlannen(t), 0), komend = leerBlokken().filter(l => blokStaat(l) === 'komt').length;
  return { nog, komend, knoppen: [nog >= 5 ? knop('nupil planauto', () => planLeren(teDoen), 'Plan voor mij') : null] };
}
// Zelden nodig, dus stil onderaan de zijbalk.
function plannerExtra() {
  const komt = leerBlokken().filter(l => blokStaat(l) === 'komt').map(l => l.id);
  return [komt.length ? knop('zijkeus stil_', () => zetBlokken(inst.leerblokken.filter(l => !komt.includes(l.id)), 'Alles gewist.'), ikoon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'), 'Planning wissen') : null, knop('zijkeus stil_ planhulp', () => rondleiding(true), ikoon('M12 4a8 8 0 100 16 8 8 0 000-16M9.800 9.800a2.300 2.300 0 114 1.600c-.9.8-1.800 1.200-1.800 2.300M12 16.300h.1'), 'Hoe werkt dit?')].filter(Boolean);
}
function plannerBeeld() {
  const taken = leerTaken(), start = weekStart(), p = leerPlan(), dagen = Array.from({ length: 7 }, (_, i) => plusDagen(start, i)).filter(d => p.weekend || d.getDay() % 6 || leerBlokken().some(l => +dag0(l.van) === +d)), mijn = leerBlokken(), eindWeek = plusDagen(start, 7), hier = mijn.filter(l => new Date(l.van) >= start && new Date(l.van) < eindWeek);
  if (leerOpen === undefined || leerOpen && !taken.some(t => t.id === leerOpen)) leerOpen = (taken.find(t => nogPlannen(t) >= 5 && dag0(t.van) > dag0(new Date())) || taken[0])?.id;
  const inhoud = dagen.map(d => ({ d, ...dagInhoud(d) })), begin = inhoud.map(x => { const uit = schoolUit(x.blokken), we = x.d.getDay() % 6 === 0; return uit ? Math.floor(uit / 60) * 60 : we || x.vrij ? 10 * 60 : 16 * 60; });
  const van = Math.min(16 * 60, ...begin, ...hier.map(l => Math.floor(minuten(l.van) / 60) * 60)), tot = Math.max(p.laat ? 21 * 60 : 22 * 60, ...hier.map(l => Math.min(1440, Math.ceil((minuten(l.van) + l.min) / 60) * 60))), ruimte = innerHeight - 32 - ($('kop').offsetHeight || 112) - 22 - 56 - 96, H = Math.max(66, Math.min(104, ruimte / ((tot - van) / 60))), y = m => (Math.max(van, Math.min(tot, m)) - van) / 60 * H;
  const veld = el('div', 'planveld'); veld.style.height = y(tot) + 'px'; Object.assign(veld.dataset, { van, tot, uur: H });
  const as = el('div', 'planas'); for (let m = van; m <= tot; m += 60) { const s = el('span', '', klok(m)); s.style.top = y(m) + 'px'; as.append(s); if (m > van && m < tot) { const l = el('i', 'planlijn'); l.style.top = y(m) + 'px'; veld.append(l); } }
  inhoud.forEach(x => {
    const kol = el('div', 'plankol' + (isVandaag(x.d) ? ' nu' : '') + (x.d < dag0(new Date()) ? ' weg' : '')); kol.dataset.dag = +x.d;
    const uit = schoolUit(x.blokken), vak = x.blokken.filter(b => !schoolBlok_(b) && b.tot > van && b.van < tot), plek = banen(vak);
    if (uit > van) { const q = el('span', 'planbezet planschool', el('b', '', 'School'), el('span', '', 'tot ' + klok(uit))); Object.assign(q.style, { top: 0, left: 0, width: '100%', height: y(uit) - 3 + 'px' }); kol.append(q); }
    kol.dataset.uit = uit;
    for (const b of vak) {
      const { baan, n } = plek.get(b), top = y(b.van), hoog = Math.max(26, y(b.tot) - top - 3); let q;
      if (b.leer) q = planBlok(b.leer, hoog, H); else { q = el('span', 'planbezet', el('b', '', naamBlok(b)), hoog > 44 ? el('span', '', `${klok(b.van)} tot ${klok(b.tot)}`) : null); q.dataset.tip = `${naamBlok(b)}, ${klok(b.van)} tot ${klok(b.tot)}`; }
      Object.assign(q.style, { top: top + 'px', height: hoog + 'px', left: baan / n * 100 + '%', width: 100 / n + '%' }); kol.append(q);
    }
    if (isVandaag(x.d) && nuMin() > van && nuMin() < tot) { const l = el('i', 'plannu'); l.style.top = y(nuMin()) + 'px'; kol.append(l); }
    veld.append(kol);
  });
  const koppen = el('div', 'plankoppen', ...dagen.map(d => el('b', isVandaag(d) ? 'nu' : '', `${d.toLocaleDateString('nl-BE', { weekday: 'short' })} ${d.getDate()}`))), gemist = gemisteBlokken();
  const links = el('div', 'planlinks', ...(gemist.length ? [el('div', 'gemistkaart', el('b', '', gemist.length === 1 ? 'Eén blok overgeslagen' : `${gemist.length} blokken overgeslagen`), ...gemist.slice(0, 3).map(l => el('div', 'gemistrij', vakTegel(l.taak.vak || l.taak.naam), el('span', 'groei', el('b', '', deelNaam(l) || vakKaal(l.taak.vak) || titelTaak(l.taak)), `${dagTekst(l.van)}, ${duurKort(l.min)}`), knop('gemistknop', () => herplan(l), 'Ander moment'), meerKnop(() => leerActies(l), 'dit blok'))))] : []),
    el('div', 'deelkop', el('h3', '', 'Te leren'), taken.length ? el('span', '', 'sleep naar je week') : null), ...(taken.length ? taken.map(leerKaart) : [el('p', 'stil_', 'Zodra er een toets in je agenda staat, kan je hier het leren plannen.'), knop('knop stil', () => bewerk('agenda', null, { soort: 'taak', type: 'Toets' }), '+ Toets')]));
  if (taken.length && !BEKIJK && !inst.plannergezien) setTimeout(() => rondleiding(), rustig() ? 0 : 700);
  const uit = el('div', 'planner', links, el('div', 'planrechts', el('span'), koppen, as, veld)); uit.style.setProperty('--dagen', dagen.length); return uit;
}
// Een blok toont het vak en van wanneer tot wanneer. Onderaan trek je het langer of korter.
function planBlok(l, hoog, H) {
  const s = blokStaat(l), t = l.taak, tijd = el('span', 'bloktot'), toon = min => { tijd.textContent = `${uur(l.van)}–${klok((minuten(l.van) + min) % 1440)}`; }; toon(l.min);
  const q = el('button', `planblok ${s}` + (hoog < 42 ? ' laag' : hoog > 60 ? ' hoog' : ''), el('span', 'blokboven', s === 'gedaan' ? el('span', 'vt', teken_('vink')) : vakTegel(t.vak || t.naam, false), el('b', '', leerNaam(l)), el('b', 'blokvan', uur(l.van))), tijd, s === 'gemist' && hoog > 62 ? el('span', 'blokmis', 'Niet gedaan') : null);
  q.type = 'button'; q.dataset.tip = `${leerNaam(l)}, ${blokTijd(l)}`; vakKleur(q, t.vak || t.naam); q.setAttribute('aria-label', `Leren voor ${leerNaam(l)}${t.vak ? ', ' + vakKaal(t.vak) : ''}, ${dagTekst(l.van)} ${blokTijd(l)}${s === 'komt' ? '' : s === 'gedaan' ? ', gedaan' : ', niet gedaan'}`); q.dataset.flip = 'L' + l.id;
  metMenu(q, () => leerActies(l)); metOpen(q, 'a' + l.id, () => openBlokPop(l, q)); sleepLeer(q, () => l, () => openBlokPop(l, q));
  if (s === 'komt') {
    const rek = el('i', 'rek'); rek.setAttribute('aria-hidden', 'true'); q.append(rek);
    rek.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault(); sluitPop(); const y0 = e.clientY; let min = l.min; rek.setPointerCapture(e.pointerId); q.classList.add('rekt'); q.classList.remove('laag'); q._sleep = Infinity;
      rek.onpointermove = ev => { min = Math.max(10, Math.min(240, 1440 - minuten(l.van), Math.round((l.min + (ev.clientY - y0) / H * 60) / 5) * 5)); q.style.height = Math.max(26, min / 60 * H - 3) + 'px'; toon(min); };
      rek.onpointerup = rek.onpointercancel = () => { rek.onpointermove = null; q.classList.remove('rekt'); q._sleep = performance.now(); if (min !== l.min) wijzigBlok(l.id, { min }, `Nu ${duurKort(min)}.`); else teken(); };
    });
  }
  return q;
}
// Slepen naar een dag en uur, op het kwartier. Zonder slepen is het een gewone klik.
function sleepLeer(n, wat, klik) {
  n.addEventListener('pointerdown', e => {
    if (e.button) return; const x0 = e.clientX, y0 = e.clientY, r = n.getBoundingClientRect(); let s = null, laatst = e, rol = null;
    const beweeg = ev => {
      laatst = ev;
      if (!s) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; const veld = $('scherm').querySelector('.planveld'); if (!veld) return; const w = wat(), H = +veld.dataset.uur, spook = el('div', 'planspook', vakTegel(w.taak.vak || w.taak.naam, false), el('b', '', duurKort(w.min))); vakKleur(spook, w.taak.vak || w.taak.naam); spook.style.width = veld.querySelector('.plankol').offsetWidth + 'px'; spook.style.height = Math.max(26, w.min / 60 * H - 3) + 'px'; document.body.append(spook); s = { w, veld, H, spook, dy: w.id ? e.clientY - r.top : 18, dx: w.id ? e.clientX - r.left : spook.offsetWidth / 2, plek: null }; document.documentElement.classList.add('sleept'); n.classList.add('gepakt'); tipWeg(); sluitPop();
        // Vlak bij de rand schuift de pagina mee.
        rol = setInterval(() => { const v = laatst.clientY > innerHeight - 50 ? 14 : laatst.clientY < 50 ? -14 : 0; if (v) { scrollBy(0, v); beweeg(laatst); } }, 16); }
      ev.preventDefault?.(); const kol = [...s.veld.querySelectorAll('.plankol')].find(k => { const q = k.getBoundingClientRect(); return ev.clientX >= q.left - 3 && ev.clientX <= q.right + 3 && ev.clientY >= q.top - 40 && ev.clientY <= q.bottom + 30; }); s.plek = null; s.veld.querySelectorAll('.plankol').forEach(k => k.classList.toggle('doel', k === kol && !k.classList.contains('weg')));
      if (kol && !kol.classList.contains('weg')) { const q = kol.getBoundingClientRect(), m = Math.min(1440 - s.w.min, Math.max(+s.veld.dataset.van, +kol.dataset.uit, Math.round((+s.veld.dataset.van + (ev.clientY - s.dy - q.top) / s.H * 60) / 15) * 15)), van = opUur(new Date(+kol.dataset.dag), m); if (new Date(van) > new Date()) { s.plek = van; s.spook.style.transform = `translate(${q.left}px,${q.top + (m - s.veld.dataset.van) / 60 * s.H}px)`; s.spook.querySelector('b').textContent = `${klok(m)}–${klok(m + s.w.min)}`; } }
      s.spook.classList.toggle('kan', !!s.plek); if (!s.plek) { s.spook.style.transform = `translate(${ev.clientX - s.dx}px,${ev.clientY - s.dy}px)`; s.spook.querySelector('b').textContent = duurKort(s.w.min); }
    };
    const los = ev => {
      clearInterval(rol); removeEventListener('pointermove', beweeg); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); removeEventListener('keydown', esc, true); if (!s) return;
      document.documentElement.classList.remove('sleept'); n.classList.remove('gepakt'); s.spook.remove(); s.veld.querySelectorAll('.doel').forEach(k => k.classList.remove('doel')); n._sleep = performance.now(); if (ev.type !== 'pointerup' || !s.plek) return;
      const { w, plek } = s, id = w.id || crypto.randomUUID(); zetBlokken([...(inst.leerblokken || []).filter(x => x.id !== id), { id, t: w.t, van: plek, min: w.min, d: w.d }], w.id ? `Verplaatst naar ${dagTekst(plek)} ${uur(plek)}.` : '');
      // Net gezet: meteen de lengte en het uur kunnen kiezen.
      if (!w.id) { const l = leerBlokken().find(x => x.id === id), k = [...document.querySelectorAll('#scherm .planblok')].find(x => x.dataset.open === 'a' + id); if (l && k) openBlokPop(l, k); }
    };
    const esc = ev => { if (ev.key === 'Escape' && s) { ev.stopPropagation(); los({ type: 'weg' }); } };
    addEventListener('pointermove', beweeg, { passive: false }); addEventListener('pointerup', los); addEventListener('pointercancel', los); addEventListener('keydown', esc, true);
  });
  n.onclick = () => { if (!(performance.now() - (n._sleep ?? -999) < 250)) klik(); };
}

// ---------- rondleiding: de allereerste keer, en altijd opnieuw via Uitleg ----------
function rondleiding(opnieuw) {
  if (document.querySelector('dialog[open]') || smal() || scherm !== 'agenda' || beeld() !== 'planner' || !opnieuw && inst.plannergezien) return;
  naarHoogte(0); sluitPop(); const zoekt = s => $('scherm').querySelector(s), kaart_ = zoekt('.leerkaart'), veld = zoekt('.planveld'); if (!veld) return;
  const kol = [...veld.querySelectorAll('.plankol:not(.weg)')], doelKol = kol[Math.min(kol.length - 1, Math.max(1, Math.floor(kol.length / 2)))] || veld.querySelector('.plankol'), kleur = kaart_ ? kaart_.style.getPropertyValue('--vk') : '#2264DC', op = kaart_ ? kaart_.style.getPropertyValue('--op') : '#fff', H = +veld.dataset.uur;
  const stappen = [
    { bij: () => kaart_ || zoekt('.planlinks'), titel: 'Je toetsen', tekst: 'Hier staat elke toets die eraan komt, met hoeveel je nog moet inplannen. Klik op een toets om te kiezen hoelang je wil leren, of om ze te splitsen in delen.' },
    { bij: () => veld, mee: kaart_, hoek: true, titel: 'Sleep een toets naar je week', tekst: 'Laat ze los op een vrij moment. Grijs is bezet: school of een afspraak.', demo: 'sleep' },
    { bij: () => doelKol, titel: 'Kies zelf hoelang', tekst: 'Trek onderaan aan een blok om het langer of korter te maken. Klik erop om het uur te veranderen of het weg te halen.', demo: 'rek' },
    { bij: () => document.querySelector('.planauto') || document.querySelector('.bladeren'), titel: 'En dan?', tekst: 'Op het moment zelf staat het blok op Vandaag, met een startknop. Sla je het over, dan zoekt Gradus met één klik een ander moment. Geen zin om te slepen? Kies dan Plan voor mij, bovenaan.' }];
  const d = el('dialog', 'rondleiding'), gat = el('div', 'rondgat'), tegel_ = el('div', 'rondkaart'), spook = el('div', 'ronddemo'); let nr = 0, anim = [];
  d.setAttribute('aria-labelledby', 'rondtitel'); spook.style.background = kleur; spook.style.color = op; spook.setAttribute('aria-hidden', 'true');
  const klaar = () => { anim.forEach(a => a.cancel()); d.close(); d.remove(); removeEventListener('resize', toon); if (!inst.plannergezien) bewaarInst({ plannergezien: true }).catch(() => {}); };
  function toon() {
    const s = stappen[nr], a = s.bij().getBoundingClientRect(), e = s.mee?.getBoundingClientRect(), m = 8, r = e ? new DOMRect(Math.min(a.left, e.left), Math.min(a.top, e.top), Math.max(a.right, e.right) - Math.min(a.left, e.left), Math.max(a.bottom, e.bottom) - Math.min(a.top, e.top)) : a, boven = Math.max(6, r.top - m), onder = Math.min(innerHeight - 6, r.bottom + m); Object.assign(gat.style, { left: r.left - m + 'px', top: boven + 'px', width: r.width + 2 * m + 'px', height: onder - boven + 'px' });
    const verder = knop('knop', () => { if (nr === stappen.length - 1) return klaar(); nr++; toon(); }, nr === stappen.length - 1 ? 'Aan de slag' : 'Volgende'), titel = el('h3', '', s.titel); titel.id = 'rondtitel';
    tegel_.replaceChildren(titel, el('p', '', s.tekst), el('div', 'rondonder', el('span', 'rondstip', ...stappen.map((_, i) => el('i', i === nr ? 'aan' : ''))), nr < stappen.length - 1 ? knop('knop stil', klaar, 'Overslaan') : knop('knop stil', () => { nr = 0; toon(); }, 'Opnieuw'), verder)); verder.focus({ preventScroll: true });
    const b = tegel_.offsetWidth, h = tegel_.offsetHeight, past = r.right + m + 16 + b < innerWidth, links_ = past ? r.right + m + 16 : r.left - m - 16 - b, zijkant = past || links_ > 12;
    Object.assign(tegel_.style, s.hoek ? { left: Math.min(innerWidth - b - 28, a.right - b - 12) + 'px', top: innerHeight - h - 28 + 'px' } : r.height < 90 ? { left: Math.max(12, Math.min(innerWidth - b - 28, r.left - 100)) + 'px', top: r.bottom + m + 16 + 'px' } : zijkant ? { left: links_ + 'px', top: Math.max(12, Math.min(innerHeight - h - 12, r.top + 20)) + 'px' } : { left: Math.max(12, Math.min(innerWidth - b - 12, r.left)) + 'px', top: Math.max(12, r.top - m - 16 - h) + 'px' });
    anim.forEach(a => a.cancel()); anim = []; spook.hidden = !s.demo; if (!s.demo) return;
    const k = doelKol.getBoundingClientRect(), uit = +doelKol.dataset.uit, y0 = k.top + (Math.max(uit + 60, +veld.dataset.van + 60) - veld.dataset.van) / 60 * H, c = (kaart_ || zoekt('.planlinks')).getBoundingClientRect(), opt = { duration: 2600, iterations: 3, fill: 'both', easing: 'cubic-bezier(.4,0,.2,1)' };
    spook.replaceChildren(el('b', '', s.demo === 'sleep' ? '40 min' : ''), el('i')); Object.assign(spook.style, { width: k.width + 'px', height: 40 / 60 * H + 'px', left: k.left + 'px', top: y0 + 'px' }); if (rustig()) return;
    if (s.demo === 'sleep') anim.push(spook.animate([{ transform: `translate(${c.left + 60 - k.left}px,${c.top + 14 - y0}px) scale(.94)`, opacity: 0 }, { transform: `translate(${c.left + 60 - k.left}px,${c.top + 14 - y0}px)`, opacity: 1, offset: .15 }, { transform: 'none', opacity: 1, offset: .62 }, { transform: 'none', opacity: 1 }], opt));
    else anim.push(spook.animate([{ height: 40 / 60 * H + 'px' }, { height: 40 / 60 * H + 'px', offset: .15 }, { height: 85 / 60 * H + 'px', offset: .5 }, { height: 85 / 60 * H + 'px', offset: .65 }, { height: 60 / 60 * H + 'px' }], opt));
  }
  d.addEventListener('cancel', e => { e.preventDefault(); klaar(); }); d.append(gat, spook, tegel_); document.body.append(d); d.showModal(); toon(); addEventListener('resize', toon);
}

// ---------- Vandaag ----------
function leerVandaag() {
  const l = leerBlokken().filter(b => +dag0(b.van) === +dag0(new Date()) && blokStaat(b) !== 'gedaan'), oud = gemisteBlokken().filter(b => +dag0(b.van) !== +dag0(new Date())).slice(0, 2); if (!l.length && !oud.length) return null;
  const naam = leerNaam, metVak = (b, tekst) => [vakKaal(b.taak.vak), tekst].filter(Boolean).join(', ');
  return deel('Leren', l.length ? duurKort(l.reduce((a, b) => a + b.min, 0)) : '', ...l.map(b => { const mis = blokStaat(b) === 'gemist'; return metMenu(rij_(vakTegel(b.taak.vak || b.taak.naam), naam(b), metVak(b, mis ? `was om ${uur(b.van)}, kan nog altijd` : blokTijd(b)), knop('knop stil klein', () => startBlok(b), 'Start')), () => leerActies(b)); }),
    ...oud.map(b => metMenu(rij_(vakTegel(b.taak.vak || b.taak.naam), naam(b), metVak(b, `overgeslagen ${dagTekst(b.van)}`), knop('knop stil klein', () => herplan(b), 'Verzet')), () => leerActies(b))));
}
