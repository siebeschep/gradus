// Boekentas: welke vakken je de volgende schooldag hebt en wat er per vak altijd mee moet. Afvinkbaar.
// Bewaard bij je instellingen: { spullen: { sleutel: { vak, l: [...], geen } }, af: { dag, l: [...], klaar } }.
// De avondmelding (intern.boekentas in de database) leest dezelfde gegevens.
const tasVan = () => inst.boekentas || {};
const vakKaal = n => String(n || '').slice(0, String(n || '').length - vakAchter(n).length).trim().replace(/\s*\+\s*en\s+/i, ' en '); // "Chemie + en labo (3)" wordt "Chemie en labo"
// Voor plaatsen waar weinig ruimte is.
const kortVak = n => vakKaal(n).replace(/^lichamelijke opvoeding\b/i, 'LO');
// Onder de naam die je ziet, of onder de naam van vóór een hernoeming.
const tasRegel = (naam, oud) => tasVan().spullen?.[vakSleutel(naam)] || (oud && tasVan().spullen?.[vakSleutel(oud)]) || {};
const lesVak = e => e.soort === 'les' && !e.heleDag && !!e.vak;

function tasVakken(dag) {
  const per = new Map();
  for (const e of zichtbareAgenda()) {
    if (!lesVak(e) || dagSleutel(e.van) !== dag) continue;
    const s = vakSleutel(e.vak), al = per.get(s);
    if (!al) per.set(s, { s, naam: vakKaal(e.vak), oud: e.rij?.bron?.vak, van: e.van, tot: e.tot }); else { if (e.van < al.van) al.van = e.van; if (e.tot > al.tot) al.tot = e.tot; }
  }
  return [...per.values()].sort((a, b) => new Date(a.van) - new Date(b.van)).map(v => ({ ...v, ...tasRegel(v.naam, v.oud), naam: v.naam })).filter(v => !v.geen);
}
// 's Ochtends tot je eerste les: vandaag. Na je laatste les (of vanaf 12 uur op een dag zonder les): morgen. Anders niets.
function tasDag(nu = new Date()) {
  const k = dagSleutel(nu), lessen = zichtbareAgenda().filter(e => lesVak(e) && dagSleutel(e.van) === k);
  if (lessen.length) {
    if (nu < Math.min(...lessen.map(e => new Date(e.van)))) return k;
    if (nu < Math.max(...lessen.map(e => new Date(e.tot || e.van)))) return null;
  } else if (nu.getHours() < 12) return null;
  const m = dag0(nu); m.setDate(m.getDate() + 1); return dagSleutel(m);
}
const tasPunten = vakken => vakken.flatMap(v => ['v:' + v.s, ...(v.l || []).map(x => `s:${v.s}:${x}`)]);

let tasBewaar = null;
function boekentasKaart() {
  const dag = tasDag(), vakken = dag ? tasVakken(dag) : []; if (!vakken.length) return null;
  const nodig = tasPunten(vakken), af = new Set((tasVan().af?.dag === dag ? tasVan().af.l : []).filter(x => nodig.includes(x)));
  const vandaag = dag === dagSleutel(new Date()), teller = el('small', 'mut'), balk = el('i'), klaar = el('p', 'tasklaar', '✓ Je boekentas is klaar.');
  const stand = () => { teller.textContent = `${af.size} van ${nodig.length}`; balk.style.width = af.size / nodig.length * 100 + '%'; klaar.hidden = af.size < nodig.length; };
  // Meteen tonen, even later bewaren: zo kan je vlot achter elkaar tikken.
  const zet = (sleutels, wel) => {
    sleutels.forEach(x => wel ? af.add(x) : af.delete(x)); k.querySelectorAll('[data-tas]').forEach(n => { n.checked = af.has(n.dataset.tas); n.closest('.tasrij').classList.toggle('af', n.checked); });
    const was = klaar.hidden; stand(); if (was && !klaar.hidden) { navigator.vibrate?.(12); if (!rustig()) klaar.animate([{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); }
    const nieuw_ = inst.boekentas = { ...tasVan(), af: { dag, l: [...af], klaar: af.size >= nodig.length } }; // vasthouden: een verversing mag dit niet terugdraaien
    clearTimeout(tasBewaar); tasBewaar = setTimeout(() => { tasBewaar = null; bewaarInst({ boekentas: nieuw_ }).catch(e => meldFout('Niet gelukt: ' + e.message)); }, 500);
  };
  const rij = (sleutel, naam, extra, klas = '') => {
    const i = el('input'); Object.assign(i, { type: 'checkbox', checked: af.has(sleutel), disabled: !!BEKIJK }); i.dataset.tas = sleutel; i.onchange = () => zet([sleutel], i.checked);
    return el('div', 'tasrij ' + klas + (i.checked ? ' af' : ''), el('label', '', i, extra, el('span', 'tasnaam', naam)));
  };
  const metSpullen = vakken.some(v => v.l?.length);
  const k = kaart('Boekentas voor ' + (vandaag ? 'vandaag' : 'morgen'), el('div', 'taskop', teller, el('div', 'tasbalk', balk)),
    el('div', 'taslijst', ...vakken.flatMap(v => {
      const r = rij('v:' + v.s, v.naam, stip(v.naam), 'tasvak');
      if (!BEKIJK) { const p = knop('pen tasplus', () => tasVenster(v.naam, v.oud), ikoon(v.l?.length ? 'M4 20l4-1L19 8l-3-3L5 16z' : 'M12 5v14M5 12h14')); p.setAttribute('aria-label', 'Vaste spullen voor ' + v.naam); r.append(p); }
      return [r, ...(v.l || []).map(x => rij(`s:${v.s}:${x}`, x, null, 'tasding'))];
    })),
    klaar, metSpullen || BEKIJK ? null : el('p', 'mut', 'Moet er bij een vak altijd iets mee, zoals je turnzak? Tik op + naast het vak.'),
    BEKIJK ? null : el('div', 'knoppen', knop('knop stil', () => { const alles = af.size < nodig.length; zet(nodig, alles); alles_.textContent = alles ? 'Alles uitvinken' : 'Alles afvinken'; }, af.size < nodig.length ? 'Alles afvinken' : 'Alles uitvinken')));
  const alles_ = k.querySelector('.knoppen button'); k.addEventListener('change', () => { if (alles_) alles_.textContent = af.size < nodig.length ? 'Alles afvinken' : 'Alles uitvinken'; });
  k.classList.add('boekentas'); stand(); return k;
}

// Ideeën die bij het vak passen; de rest typ je zelf.
const TASIDEE = [[/lichamelijke|\blo\b|sport|zwem/i, ['Turnzak', 'Sportschoenen', 'Drinkfles']], [/wiskunde/i, ['Rekenmachine', 'Geodriehoek', 'Passer']], [/fysica|chemie|biolog|labo|stem|btcsw|wetenschap/i, ['Labojas', 'Rekenmachine', 'Labobundel']], [/aardrijk/i, ['Atlas']], [/frans|engels|duits|nederlands|spaans|latijn|grieks/i, ['Woordenboek', 'Leesboek']]];
function tasVenster(naam, oud) {
  const r = tasRegel(naam, oud), l = [...(r.l || [])], d = $('venster'), form = el('form');
  const lijst_ = el('div', 'tasding-lijst'), ideeen = el('div', 'tasidee'), veld = el('input'); Object.assign(veld, { type: 'text', maxLength: 40, placeholder: 'Bv. turnzak', enterKeyHint: 'done', autocomplete: 'off' });
  const erbij = t => { t = t.trim(); if (!t) return; if (l.length >= 12) return toast('Meer dan 12 spullen gaat niet.'); if (!l.some(x => x.toLowerCase() === t.toLowerCase())) l.push(t); toon(); };
  const toon = () => {
    lijst_.replaceChildren(...(l.length ? l.map((x, i) => { const w = knop('pen', () => { l.splice(i, 1); toon(); }, '✕'); w.setAttribute('aria-label', 'Verwijder ' + x); return el('div', 'regel', el('span', 'groei', x), w); }) : [el('p', 'mut', 'Nog niets.')]));
    const over = [...(TASIDEE.find(([re]) => re.test(naam))?.[1] || []), 'Handboek', 'Map', 'Laptop'].filter(x => !l.some(y => y.toLowerCase() === x.toLowerCase())).slice(0, 5);
    ideeen.replaceChildren(...over.map(x => knop('filterchip', () => erbij(x), '+ ' + x)));
  };
  veld.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); erbij(veld.value); veld.value = ''; } };
  const geen = el('input'); Object.assign(geen, { type: 'checkbox', checked: !!r.geen });
  form.append(el('h3', '', naam), el('p', 'mut', 'Wat moet er altijd mee als je dit vak hebt?'), lijst_,
    el('div', 'tasveld', veld, knop('knop stil', () => { erbij(veld.value); veld.value = ''; veld.focus(); }, 'Toevoegen')), ideeen,
    el('label', 'keuze heledag', geen, 'Niet tonen in mijn boekentas'),
    el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer')));
  veld.ariaLabel = 'Nieuw ding'; form.querySelector('h3').id = 'vtitel';
  form.onsubmit = e => {
    e.preventDefault(); erbij(veld.value); veld.value = '';
    const spullen = { ...tasVan().spullen }; if (oud) delete spullen[vakSleutel(oud)]; delete spullen[vakSleutel(naam)];
    if (l.length || geen.checked) spullen[vakSleutel(naam)] = { vak: naam, ...(l.length ? { l } : {}), ...(geen.checked ? { geen: true } : {}) };
    clearTimeout(tasBewaar); tasBewaar = null;
    const nieuw_ = inst.boekentas = { ...tasVan(), spullen };
    // Kwam er iets bij of viel er iets weg: is de tas dan nog (of nu net) klaar?
    if (nieuw_.af) { const nodig = tasPunten(tasVakken(nieuw_.af.dag)); nieuw_.af = { ...nieuw_.af, klaar: nodig.length > 0 && nodig.every(x => nieuw_.af.l.includes(x)) }; }
    d.close(); doe(async () => { await bewaarInst({ boekentas: nieuw_ }); teken(); });
  };
  toon(); delete d.dataset.uitleg; delete d.dataset.ophalen; d.replaceChildren(form); toonDialoog(d);
}
// Bij Profiel: al je vakken op één plek.
function tasInstelKaart() {
  if (BEKIJK || !aan('boekentas') || !aan('agenda')) return null;
  const per = new Map();
  for (const e of agenda()) if (lesVak(e) && !per.has(vakSleutel(e.vak))) per.set(vakSleutel(e.vak), { naam: vakKaal(e.vak), oud: e.rij?.bron?.vak });
  const l = [...per.values()].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  return kaart('Vaste spullen per vak', el('p', 'mut', 'Na je laatste les staat op Vandaag wat er de volgende schooldag in je tas moet.'),
    ...(l.length ? l.map(v => { const r = tasRegel(v.naam, v.oud), k = knop('tasvakrij', () => tasVenster(v.naam, v.oud), stip(v.naam), el('span', 'groei', el('b', '', v.naam), el('small', 'mut', r.geen ? 'Niet in je boekentas' : r.l?.join(', ') || 'Niets extra')), el('span', 'menupijl', ikoon('M9 5l7 7-7 7'))); return k; }) : [leeg('Zodra je rooster er is, staan je vakken hier.')]));
}
