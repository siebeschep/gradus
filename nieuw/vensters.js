// Alle kleine vensters in dezelfde vorm als Toevoegen: gekleurde kop, velden, knoppen onderaan.
// klein: true is een blad onderaan op gsm en een smal venster op laptop, voor één of twee vragen.
// Wordt vóór app.js geladen: hier staan enkel functies.
const vakVlak = naam => { const k = naam ? vakStijl(naam).kleur : '#FFC629'; return k.startsWith('var') ? '#1B1D24' : k; };
const nfGebied = (waarde, extra, zet) => { const t = el('textarea', 'nfin'); Object.assign(t, { rows: 4, value: waarde || '', ...extra }); t.oninput = () => { t.closest('.nfveld')?.nfGoed?.(); zet(t.value); }; return t; };
const nfUitleg = t => el('p', 'nfuitleg', t);
const nfSeg = (l, nu, zet) => { const s = el('div', 'seg', ...l.map(([w, t]) => { const k = knop('', () => { s.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === k)); zet(w); }, t); k.setAttribute('aria-pressed', w === nu); return k; })); return s; };
const nfTips = (l, f) => el('div', 'tipjes nftips', ...l.map(t => knop('', () => f(t), t)));
// Een lijst waar je er één uit kiest, met een rondje rechts.
const nfKeuzes = (l, nu, zet) => { const v = el('div', 'ftaken'); v.append(...l.map(([w, tegel, titel, sub]) => { const k = knop('ftaak' + (w === nu ? ' aan' : ''), () => { v.querySelectorAll('.ftaak').forEach(x => { x.classList.toggle('aan', x === k); x.setAttribute('aria-pressed', x === k); }); zet(w); }, tegel, el('span', 'groei', el('b', 'knip', titel), sub ? el('span', 'knip', sub) : null), el('i', 'fkeus', teken_('vink'))); k.setAttribute('aria-pressed', w === nu); return k; })); return v; };
const nfDicht = () => { const d = $('venster'); delete d.dataset.vuil; d.close(); };

// ---------- notities ----------
// Schrijven met een balk voor opmaak en formules, en een voorbeeld om na te kijken.
function nfSchrijver({ titel = '', tekst = '', foto, extra }) {
  const T = el('input', 'nftitelin'), X = el('textarea', 'nfin nfschrijf'), kijk = el('div', 'nfkijk'), seg = nfSeg([['', 'Schrijven'], ['kijk', 'Voorbeeld']], '', w => { X.hidden = !!w; balk.hidden = !!w; kijk.hidden = !w; if (w) kijk.replaceChildren(X.value.trim() ? toonTekst(X.value) : el('p', 'nfuitleg', 'Je notitie is nog leeg.')); });
  Object.assign(T, { type: 'text', value: titel, maxLength: 200, placeholder: 'Titel', autocomplete: 'off', enterKeyHint: 'next' }); T.setAttribute('aria-label', 'Titel'); T.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); X.focus(); } }; Object.assign(X, { value: tekst, maxLength: 20000, placeholder: 'Schrijf hier je notitie' }); X.setAttribute('aria-label', 'Notitie'); kijk.hidden = true;
  // Zet tekst op de plaats van de cursor; wat geselecteerd was, komt waar ▢ staat.
  const invoeg = (sjabloon, formule) => {
    const a = X.selectionStart, b = X.selectionEnd, keuze = X.value.slice(a, b), voor = X.value.slice(0, a), regel = voor.slice(voor.lastIndexOf('\n') + 1), binnen = (regel.match(/\$/g) || []).length % 2 === 1;
    let stuk = sjabloon.replace('▢', keuze || (formule ? 'a' : '')); if (formule && !binnen) stuk = `$${stuk}$`; if (!formule && regel) stuk = '\n' + stuk; X.setRangeText(stuk, a, b, 'end'); X.focus({ preventScroll: true }); X.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const k = (naam, inhoud, f) => { const x = knop('nfopmaak', f, inhoud); x.setAttribute('aria-label', naam); if (muis()) x.dataset.tip = naam; x.onpointerdown = e => e.preventDefault(); return x; }; // het toetsenbord blijft open
  const breuk = el('span', 'nfbreuk', el('i', '', 'a'), el('i', '', 'b')), hoog = (a, n, soort) => { const s = el('span', '', a); s.append(el(soort, '', n)); return s; };
  const balk = el('div', 'nfbalk', k('Opsomming', ikoon('M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1'), () => invoeg('- ▢')), k('Vakje om af te vinken', ikoon('M5 5h14v14H5zM8.500 12l2.500 2.500 4.500-5'), () => invoeg('[ ] ▢')), foto ? k('Foto toevoegen', ikoon('M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.500a3 3 0 100 6 3 3 0 000-6'), foto) : null, el('i', 'nfstreep'),
    ...[['Breuk', breuk, '\\frac{▢}{b}'], ['Vierkantswortel', '√', '\\sqrt{▢}'], ['Macht', hoog('x', 'n', 'sup'), '▢^{2}'], ['Index', hoog('x', '1', 'sub'), '▢_{1}'], ['Maal', '×', '\\cdot '], ['Delta', 'Δ', '\\Delta ']].map(([n, i, s]) => k(n, i, () => invoeg(s, true))));
  return { velden: [T, seg, X, kijk, extra].filter(Boolean), balk, titel: () => T.value.trim(), tekst: () => X.value };
}
const nfFotos = (fotos, weg) => el('div', 'nffotos', ...fotos.map((f, i) => { const img = Object.assign(el('img'), { src: f.data, alt: `Foto ${i + 1}` }), k = knop('nffoto', () => toonFoto(fotos.map((x, j) => ({ id: x.id ?? j, naam: `Foto ${j + 1}.jpg`, titel: `Foto ${j + 1}`, src: async () => x.data })), f.id ?? i, img), img); k.setAttribute('aria-label', `Foto ${i + 1} bekijken`); return el('div', '', k, weg ? Object.assign(knop('nffotoweg', () => weg(f), ikoon('M6 6l12 12M18 6L6 18')), { ariaLabel: `Foto ${i + 1} verwijderen` }) : null); }));
function bekijkNotitie(vak, n) {
  const d = $('venster'), plek = el('div', ''); plek.hidden = true;
  const vink = (nr, ja) => {
    delete d.dataset.vuil; const was = n.tekst, regels = was.split('\n'); regels[nr] = regels[nr].replace(/\[( |x|X)?\]/, ja ? '[x]' : '[ ]'); n = { ...n, tekst: regels.join('\n') };
    const l = [...lijf.querySelectorAll('input')][was.split('\n').slice(0, nr).filter(r => /^\s*\[( |x|X)?\]/.test(r)).length]?.closest('label'); l?.classList.toggle('af', ja);
    schrijfNotitie(n, false).then(teken, e => { n = { ...n, tekst: was }; l?.classList.toggle('af', !ja); if (l) l.querySelector('input').checked = !ja; meldFout('Niet opgeslagen: ' + e.message); });
  }, lijf = toonTekst(n.tekst, vink);
  vormVenster({ kleur: vakVlak(vak.naam), titel: n.titel || 'Zonder titel', sub: `${kortVak(vak.naam)}, ${dagMaand(n.bijgewerkt)}`, inhoud: [n.tekst.trim() ? lijf : null, plek].filter(Boolean), sluitTekst: 'Sluiten', bewaar: 'Aanpassen', opslaan: () => { bewerkNotitie(vak, n); } });
  fotosVan(n.id).then(f => { if (f.length) { plek.hidden = false; plek.replaceChildren(nfFotos(f)); } else if (!n.tekst.trim()) { plek.hidden = false; plek.replaceChildren(nfUitleg('Deze notitie is leeg.')); } }).catch(() => { plek.hidden = false; plek.replaceChildren(nfUitleg('Je foto’s konden niet laden.')); });
}
function bewerkNotitie(vak, n) {
  let oud = [], nieuw = [], weg = [], bestaat = !!n; const id = n?.id || crypto.randomUUID(), plek = el('div', ''), kies = el('input'), blijft = () => [...oud.filter(f => !weg.includes(f.id)), ...nieuw], vuil_ = () => { $('venster').dataset.vuil = '1'; };
  const toon = () => { const l = blijft(); plek.hidden = !l.length; plek.replaceChildren(nfFotos(l, f => { if (f.id) weg.push(f.id); else nieuw = nieuw.filter(x => x !== f); vuil_(); toon(); })); }; toon();
  Object.assign(kies, { type: 'file', accept: 'image/*', multiple: true, hidden: true }); kies.onchange = async () => { try { for (const b of kies.files) { if (blijft().length >= 10) { toast('Maximaal 10 foto’s per notitie.'); break; } nieuw.push({ data: await kleineFoto(b) }); vuil_(); toon(); } plek.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }); } catch (e) { meldFout('Deze foto kan niet worden toegevoegd: ' + e.message); } kies.value = ''; };
  const S = nfSchrijver({ titel: n?.titel, tekst: n?.tekst, foto: () => kies.click(), extra: plek });
  vormVenster({ kleur: vakVlak(vak.naam), titel: n ? 'Notitie' : 'Nieuwe notitie', sub: kortVak(vak.naam), inhoud: [...S.velden, kies], balk: S.balk, verwijder: n ? async () => { if (await bevestig('Deze notitie verwijderen?')) doe(async () => { const { error } = await db.from('notities').delete().eq('id', n.id); if (error) throw new Error(error.message); notities = notities.filter(x => x.id !== n.id); nfDicht(); toast('Notitie verwijderd.'); }); } : null,
    opslaan: () => {
      if (!S.titel() && !S.tekst().trim() && !blijft().length) { toast('Deze notitie is nog leeg.'); return false; }
      const rij = { id, vak_id: vak.id, titel: S.titel(), tekst: S.tekst() };
      return doe(async () => {
        await schrijfNotitie(rij, !bestaat); bestaat = true;
        if (weg.length) { const { error } = await db.from('notitie_fotos').delete().in('id', weg); if (error) throw new Error(error.message); oud = oud.filter(f => !weg.includes(f.id)); weg = []; }
        while (nieuw.length) { const { error } = await db.from('notitie_fotos').insert({ notitie_id: id, data: nieuw[0].data }); if (error) throw new Error(error.message); nieuw.shift(); }
        nfDicht(); toast('Opgeslagen.');
      });
    } });
  if (n) fotosVan(n.id).then(f => { oud = f; toon(); }).catch(() => toast('Je foto’s konden niet laden.'));
}

// ---------- samenvattingen delen met een groep ----------
function deelNotitie(g) {
  const l = notities.slice().sort((a, b) => new Date(b.bijgewerkt) - new Date(a.bijgewerkt)), vakNaam = id => (mijnVakken().find(v => v.id === id) || {}).naam || ''; let kies = l[0], mee = false;
  if (!l.length) return vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Nog geen notities', sub: grNaam(g), inhoud: [nfUitleg('Schrijf eerst een notitie bij een van je vakken. Dan kan je ze hier delen.')], sluitTekst: 'Sluiten' });
  nfSamen(g, { titel: 'Samenvatting delen', bewaar: 'Deel', inhoud: [nfVeld('Welke notitie', nfKeuzes(l.map(n => [n, vakTegel(vakNaam(n.vak_id) || 'Notitie'), n.titel || 'Zonder titel', [vakNaam(n.vak_id) && kortVak(vakNaam(n.vak_id)), dagMaand(n.bijgewerkt)].filter(Boolean).join(', ')]), kies, n => { kies = n; })), nfSchakel('Samen bewerken', 'Anders kan de groep enkel lezen', mee, v => { mee = v; }), nfUitleg('De groep krijgt een kopie zonder foto’s. Je eigen notitie blijft van jou.')],
    opslaan: () => () => db.from('gedeelde_notities').insert({ groep_id: g.id, door: gr.ik, vak: vakNaam(kies.vak_id), titel: kies.titel || 'Zonder titel', tekst: kies.tekst, modus: mee ? 'bewerken' : 'lezen' }) });
}
function toonGedeeld(g, n) {
  const mijn = n.door === gr.ik, mag = mijn || n.modus === 'bewerken', mee = !mijn ? null : nfSchakel('Samen bewerken', 'De groep mag dit ook aanpassen', n.modus === 'bewerken', async v => { delete $('venster').dataset.vuil; const { error } = await db.from('gedeelde_notities').update({ modus: v ? 'bewerken' : 'lezen' }).eq('id', n.id); if (error) { mee.setAttribute('aria-checked', !v); return meldFout('Mislukt: ' + error.message); } n = { ...n, modus: v ? 'bewerken' : 'lezen' }; await laadPlan(g.id); teken(); });
  vormVenster({ kleur: '#FF9E8A', titel: n.titel || 'Zonder titel', sub: [n.vak && kortVak(n.vak), mijn ? 'van jou' : `van ${gr.namen[n.door] || 'iemand'}`, dagMaand(n.bijgewerkt)].filter(Boolean).join(', '), inhoud: [n.tekst.trim() ? toonTekst(n.tekst) : nfUitleg('Nog geen inhoud.'), mee, mijn ? null : knop('meldklein', () => { nfDicht(); melden('notitie', n.id); }, 'Samenvatting melden')].filter(Boolean), sluitTekst: 'Sluiten',
    verwijder: kanWeg(g, n) ? () => { nfDicht(); grWeg('gedeelde_notities', n.id); } : null, bewaar: 'Aanpassen', opslaan: mag ? () => { bewerkGedeeld(g, n); } : null });
}
function bewerkGedeeld(g, n) {
  const S = nfSchrijver({ titel: n.titel, tekst: n.tekst });
  nfSamen(g, { titel: 'Samenvatting', inhoud: S.velden, balk: S.balk, opslaan: () => async () => {
    // Heeft iemand anders ondertussen iets aangepast? Dan niet blindelings overschrijven.
    const { data, error } = await db.from('gedeelde_notities').update({ titel: S.titel() || 'Zonder titel', tekst: S.tekst() }).eq('id', n.id).eq('bijgewerkt', n.bijgewerkt).select('id');
    return { error: error || (data?.length ? null : new Error('iemand anders paste dit net aan. Kopieer je tekst en open de samenvatting opnieuw.')) };
  } });
}

// ---------- vak, link en eigen bericht ----------
function eigenVenster(soort, item, start = {}) {
  const r = item?.rij, h = { ...start, ...item }, w = {}, nieuw_ = !r, V = {}, tekst = (k, naam, extra = {}) => V[k] = nfVeld(naam, nfTekst(h[k] ?? '', extra, x => { w[k] = x.trim(); }));
  const bewaar = () => doe(async () => { await bewaarItem(soort === 'hvak' ? 'vak' : soort, r, { ...(r ? r.eigen : start), ...w }); nfDicht(); toast(nieuw_ ? 'Toegevoegd.' : 'Opgeslagen.'); });
  const deel_ = { verwijder: r ? async () => { if (await bevestig(soort === 'bestand' ? 'Deze link verwijderen?' : soort === 'bericht' ? 'Dit bericht verwijderen?' : 'Dit vak verwijderen?')) doe(async () => { await verwijderItem(r); nfDicht(); }); } : null };
  const naam = k => (w[k] ?? h[k] ?? '').toString().trim();
  if (soort === 'vak') return vormVenster({ ...deel_, klein: true, kleur: '#5BE08A', titel: nieuw_ ? 'Nieuw vak' : 'Vak aanpassen', inhoud: [tekst('naam', 'Naam', { maxLength: 80, placeholder: 'Bv. wiskunde' }), tekst('leerkracht', 'Leerkracht', { maxLength: 80, placeholder: 'Niet verplicht' })], opslaan: () => nfKlopt([V.naam, () => naam('naam') ? '' : 'Geef het vak een naam.']) && bewaar() });
  if (soort === 'hvak') {
    const getal_ = (k, n, plek) => V[k] = nfVeld(n, (() => { const i = nfTekst(h[k] === '' || h[k] === undefined || h[k] === null ? '' : cijf(Number(h[k])), { inputMode: 'decimal', maxLength: 5, placeholder: plek }, x => { const g = leesCijf(x); w[k] = !x.trim() ? '' : g === null ? NaN : String(g); }); return i; })()), mis = (k, a, b) => { const x = w[k] ?? h[k]; return x !== '' && x !== undefined && x !== null && !(Number(x) >= a && Number(x) <= b); };
    w.semester = h.semester || '1'; let tol = !!h.tolereerd;
    return vormVenster({ ...deel_, kleur: '#5BE08A', titel: nieuw_ ? 'Nieuw vak' : 'Vak aanpassen', sub: 'Punten zijn op 20', inhoud: [tekst('naam', 'Naam van het vak', { maxLength: 80, placeholder: 'Bv. statistiek' }), el('div', 'nftwee', getal_('sp', 'Studiepunten', 'Bv. 6'), getal_('doel', 'Doel op 20', 'Bv. 14')), nfVeld('Wanneer', nfSeg([['1', 'Semester 1'], ['2', 'Semester 2'], ['jaar', 'Heel jaar']], w.semester, x => { w.semester = x; })), el('div', 'nftwee', getal_('zit1', 'Punt 1e zit', 'Nog niet'), getal_('zit2', 'Punt 2e zit', 'Nog niet')), nfSchakel('Getolereerd', 'Een tekort dat wordt getolereerd', tol, x => { w.tolereerd = x; }), tekst('leerkracht', 'Docent', { maxLength: 80, placeholder: 'Niet verplicht' })],
      opslaan: () => nfKlopt([V.naam, () => naam('naam') ? '' : 'Geef het vak een naam.'], [V.sp, () => Number(w.sp ?? h.sp) >= 1 && Number(w.sp ?? h.sp) <= 60 ? '' : 'Vul een getal van 1 tot 60 in.'], ...['doel', 'zit1', 'zit2'].map(k => [V[k], () => mis(k, 0, 20) ? 'Een getal van 0 tot 20.' : ''])) && bewaar() });
  }
  if (soort === 'bestand') {
    const vakken = mijnVakken(), s = el('select'); s.setAttribute('aria-label', 'Vak'); for (const v of vakken) s.append(new Option(kortVak(v.naam), v.id)); s.value = h.vak ?? s.options[0]?.value ?? ''; w.vak = s.value; s.onchange = () => { w.vak = s.value; };
    V.url = nfVeld('Link', nfTekst(h.url, { type: 'url', inputMode: 'url', maxLength: 500, placeholder: 'Plak hier de link', autocapitalize: 'off' }, x => { w.url = x.trim(); })); V.pad = nfVeld('Map', nfTekst((h.pad || []).join(' / '), { placeholder: 'Bv. hoofdstuk 1 / oefeningen' }, x => { w.pad = x.split('/').map(y => y.trim()).filter(Boolean); }));
    return vormVenster({ ...deel_, kleur: '#5BE08A', titel: nieuw_ ? 'Nieuwe link' : 'Link aanpassen', sub: 'Bij de bestanden van je vak', inhoud: [V.url, tekst('naam', 'Naam', { maxLength: 120, placeholder: 'Bv. oefeningen op machten' }), nfVeld('Vak', s), V.pad], opslaan: () => { const adres = () => { const u = naam('url'); return u && !/^[a-z]+:/i.test(u) ? 'https://' + u : u; }, gast = () => { try { return new URL(adres()).hostname; } catch (_) { return ''; } }; if (!nfKlopt([V.url, () => gast().includes('.') && /^https:/i.test(adres()) ? '' : 'Dit is geen geldige link.'])) return false; const u = adres(), host = gast(); w.url = u; if (!naam('naam')) w.naam = host.replace(/^www\./, ''); return bewaar(); } });
  }
  const dag = h.datum ? dag0(new Date(h.datum.slice(0, 10) + 'T12:00')) : dag0(new Date()); w.datum = dagSleutel(dag);
  return vormVenster({ ...deel_, kleur: '#FF9E8A', titel: nieuw_ ? 'Eigen bericht' : 'Bericht aanpassen', sub: 'Enkel jij ziet dit', inhoud: [tekst('onderwerp', 'Onderwerp', { maxLength: 200, placeholder: 'Bv. afspraak met de leerkracht' }), V.tekst = nfVeld('Tekst', nfGebied(h.tekst, { rows: 6, maxLength: 20000, placeholder: 'Schrijf hier' }, x => { w.tekst = x; })), tekst('van', 'Van', { maxLength: 80, placeholder: 'Bv. mevrouw Peeters' }), nfVeld('Datum', nfDagen({ dag, dagen: () => [...nfVolgende(9, () => true, -8).slice(-4 - 1)].slice(0, 5), kies: x => { w.datum = dagSleutel(x); } })), nfSchakel('Ongelezen', 'Blijft gemarkeerd in je lijst', !!h.ongelezen, x => { w.ongelezen = x; })], opslaan: () => nfKlopt([V.onderwerp, () => naam('onderwerp') ? '' : 'Geef je bericht een onderwerp.']) && bewaar() });
}

// ---------- fout melden en iemand melden ----------
function meldVenster(soort, item) {
  const al = item && meldingen.find(m => m.status === 'open' && m.soort === soort && m.item_id === item.id); let tekst = '';
  const sub = !item ? '' : [item.van && soort === 'agenda' ? toonWaarde(item.van) : item.datum ? dagMaand(item.datum) : '', soort === 'punt' ? item.score : item.lokaal, item.leerkracht].filter(Boolean).join(', '), naam = item && (soort === 'bericht' ? item.onderwerp : soort === 'punt' ? item.titel : item.soort === 'les' ? kortVak(item.vak) : item.naam || kortVak(item.vak)) || 'Item';
  const kaart = item ? el('div', 'nfkaart', soort === 'bericht' ? icoonTegel('praat') : item.vak ? vakTegel(item.vak) : icoonTegel('kalender'), el('div', 'groei', el('b', '', hoofd(naam)), sub ? el('span', '', sub) : null)) : null;
  if (al) return vormVenster({ klein: true, kleur: '#FFC629', titel: 'Al gemeld', sub: 'De beheerder bekijkt je melding', inhoud: [kaart, nfVeld('Je schreef', el('p', 'nfcitaat', al.tekst))], sluitTekst: 'Sluiten' });
  const veld = nfGebied('', { maxLength: 1000, placeholder: !item ? 'Bv. de toets van wiskunde ontbreekt' : soort === 'punt' ? 'Bv. het moet 14/20 zijn' : 'Vul de juiste gegevens in' }, w => { tekst = w; }), T = nfVeld('Wat is er onjuist', !item ? null : nfTips(soort === 'punt' ? ['Fout punt', 'Verkeerd vak', 'Dubbel item'] : soort === 'agenda' ? ['Verkeerd uur', 'Verkeerd vak', 'Valt weg', 'Dubbel item'] : ['Foute naam', 'Dubbel item'], t => { veld.value = tekst = t + (/dubbel|weg/.test(t) ? '.' : ', het moet zijn: '); $('venster').dataset.vuil = '1'; T.nfGoed?.(); veld.focus(); veld.setSelectionRange(veld.value.length, veld.value.length); }), veld);
  vormVenster({ klein: true, kleur: '#FFC629', titel: 'Fout melden', sub: 'De beheerder past het aan', inhoud: [kaart, T, soort === 'bericht' ? nfUitleg('De beheerder kan dit bericht lezen tot je melding afgehandeld is.') : null].filter(Boolean), bewaar: 'Versturen', opslaan: () => !nfKlopt([T, () => tekst.trim().length < 3 ? 'Omschrijf kort de fout.' : '']) ? false : (async () => {
    const { error } = await db.from('meldingen').insert({ soort: item ? soort : '', item_id: item?.id || '', titel: item ? itemTitel(item) : 'Iets ontbreekt of klopt niet', tekst: tekst.trim() });
    if (error) return meldFout(/row-level security/i.test(error.message) ? 'Je hebt al veel open meldingen. Wacht tot er afgehandeld zijn.' : 'Mislukt: ' + error.message);
    nfDicht(); toast('Melding verstuurd. De beheerder bekijkt ze.'); await laad(); teken();
  })() });
}
function melden(soort, doel) {
  let reden = '', meer = ''; const wat = { bericht: 'Bericht melden', bestand: 'Bestand melden', notitie: 'Samenvatting melden', groep: 'Groep melden' }[soort] || 'Melden', R = nfVeld('Waarom', nfKeuzes([['Pesten of kwetsend', icoonTegel('praat'), 'Pesten of kwetsend'], ['Ongepaste inhoud', icoonTegel('alarm'), 'Ongepaste inhoud'], ['Reclame of oplichting', icoonTegel('M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1'), 'Reclame of oplichting'], ['Iets anders', icoonTegel('potlood'), 'Iets anders']], '', w => { reden = w; R.nfGoed?.(); })), M = nfVeld('Meer uitleg', nfGebied('', { rows: 3, maxLength: 400, placeholder: 'Niet verplicht' }, w => { meer = w; }));
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: wat, sub: 'Enkel de beheerder ziet dit', inhoud: [R, M], bewaar: 'Versturen', opslaan: () => !nfKlopt([R, () => reden ? '' : 'Kies een reden.'], [M, () => reden === 'Iets anders' && !meer.trim() ? 'Omschrijf kort het probleem.' : '']) ? false : doe(async () => { const { error } = await db.rpc('rapporteer', { p_soort: soort, p_doel: doel, p_reden: [reden, meer.trim()].filter(Boolean).join(': ') }); if (error) throw error; nfDicht(); toast('Melding verstuurd. De beheerder bekijkt ze.'); }) });
}

// ---------- doel, eigen datum, verplaatsen ----------
function doelVenster(titel, huidig, max, bewaar) {
  let w = huidig ?? null; const i = el('input', 'nfcijfer'), stap = max === 100 ? 5 : 1, zet = x => { w = Math.max(stap, Math.min(max, x)); i.value = cijf(w); D.nfGoed?.(); }; Object.assign(i, { type: 'text', inputMode: 'decimal', maxLength: 5, autocomplete: 'off', placeholder: '–', value: huidig ? cijf(huidig) : '' }); i.setAttribute('aria-label', 'Doel'); i.oninput = () => { D.nfGoed?.(); w = leesCijf(i.value); }; i.onfocus = () => i.select();
  const k = (n, t, naam) => { const b = knop('fstap', () => zet(w === null ? max * .7 : n > 0 ? Math.floor(w / stap) * stap + stap : Math.ceil(w / stap) * stap - stap), t); b.setAttribute('aria-label', naam); return b; }, D = nfVeld(max === 100 ? 'Doel in procent' : 'Doel op 20', el('div', 'nfdoel', k(-1, '−', 'Lager'), i, k(1, '+', 'Hoger'))), bewaar_ = x => doe(async () => { await bewaar(x); nfDicht(); });
  vormVenster({ klein: true, kleur: '#5BE08A', titel, inhoud: [D], verwijder: huidig ? () => bewaar_(null) : null, verwijderTekst: 'Doel wissen', opslaan: () => !nfKlopt([D, () => w !== null && w > 0 && w <= max ? '' : `Vul een getal van 1 tot ${max} in.`]) ? false : bewaar_(w) });
}
function aftelVenster() {
  let naam = '', dag = null; const N = nfVeld('Gebeurtenis', nfTekst('', { maxLength: 60, placeholder: 'Bv. de uitstap naar Parijs' }, w => { naam = w; })), kal = nfKalender({ min: plusDagen(new Date(), 1), kies: x => { dag = x; D.nfGoed?.(); f.zegt(hoofd(nfDag(x)) + ', ' + dagenTekst(inDagen(x)).toLowerCase()); } }), D = nfVeld('Wanneer', kal);
  const f = vormVenster({ klein: true, kleur: '#FFC629', titel: 'Aftellen', sub: 'Kies een dag', inhoud: [N, D], opslaan: () => !nfKlopt([N, () => naam.trim() ? '' : 'Geef het een naam.'], [D, () => dag ? '' : 'Kies een dag.']) ? false : doe(async () => { await bewaarInst({ aftellers: [...(inst.aftellers || []).filter(a => a.datum >= dagSleutel(new Date())), { id: crypto.randomUUID(), naam: naam.trim(), datum: dagSleutel(dag) }].slice(-30) }); nfDicht(); toast('Toegevoegd.'); }) });
}
function verplaatsVenster(l) {
  let dag = dag0(plusDagen(new Date(l[0].van), 1)); const een = l.length === 1;
  const f = vormVenster({ klein: true, kleur: '#8FD3FF', titel: een ? 'Verplaatsen' : `${l.length} samen verplaatsen`, sub: hoofd(nfDag(dag)), inhoud: [een ? el('div', 'nfkaart', vakTegel(l[0].vak || l[0].naam || 'Taak'), el('div', 'groei', el('b', '', titelTaak(l[0])), el('span', '', `Nu op ${nfDag(l[0].van)}`))) : null, nfVeld('Naar welke dag', nfKalender({ dag, kies: x => { dag = x; f.zegt(hoofd(nfDag(x))); } }))].filter(Boolean), bewaar: 'Verplaatsen', opslaan: () => { nfDicht(); kiesAan = null; return doe(async () => { for (const t of l) { const o = new Date(t.van), n = new Date(dag); n.setHours(o.getHours(), o.getMinutes(), 0, 0); const v = n - o; await bewaarItem('agenda', t.rij, { ...t.rij.eigen, van: n.toISOString(), ...(t.tot ? { tot: new Date(+new Date(t.tot) + v).toISOString() } : {}) }); } teken(); toast(`Verplaatst naar ${nfDag(dag)}.`); }); } });
}

// ---------- leren inplannen en in delen splitsen ----------
function inplanVenster(t, blok) {
  sluitPop(); const gsm = smal(), nu = dag0(new Date()), dagen = []; for (let x = new Date(nu); x <= dag0(t.van) && dagen.length < 10; x = plusDagen(x, 1)) dagen.push(new Date(x));
  const stuk = nogStukken(t)[0], delen = leerDelen(t); let deel_ = blok ? blok.d : stuk?.d || delen[0]?.id, min = blok?.min || Math.min(60, Math.max(15, stuk?.rest || 40)), dag = blok && new Date(blok.van) >= nu ? dag0(blok.van) : dagen.find(x => vrijMoment(x, min) !== null) || dagen[0], zelf = !!blok && blokStaat(blok) !== 'gemist', uur_ = blok ? klok(minuten(blok.van)) : '';
  const tijd = nfUurIn(uur_, w => { zelf = true; uur_ = w; U.nfGoed?.(); stel(); }), U = nfVeld('Tijdstip', tijd), zegt = el('p', 'nfzegt'), dagRij = el('div', 'nfdagen vijf_'), deelRij = el('div', 'tipjes nftips'), snel = el('div', 'fsnel'), st = stapper(min, 5, { naam: 'Lengte' }, m => { min = m; stelTijd(); stel(); }); zegt.setAttribute('role', 'status');
  // Op gsm kies je uit de vrije momenten van die dag. Met Ander vul je zelf een uur in.
  const vrij = el('div', 'nfsoorten pgvrij'), V = gsm ? nfVeld('Vrije momenten', vrij) : null, eigen0 = blok && blokStaat(blok) === 'komt' ? { dag: +dag0(blok.van), m: minuten(blok.van) } : null; let ander = false; const knopTekst = () => { const k = $('venster').querySelector('.nfknoppen [type=submit],.nfknoppen .knop:not(.stil)'); if (gsm && k && uur_) k.textContent = `Inplannen ${opDagTekst(dag)} ${uur_}`; };
  const stelTijd = () => { if (!zelf) tijd.value = uur_ = klok(vrijMoment(dag, min, [], blok?.id) ?? 17 * 60); }, m0 = () => nfMin(uur_), chip = (naam, aan_, f) => { const k = knop('', f, naam); k.setAttribute('aria-pressed', aan_); return k; }; stelTijd();
  function stel() {
    dagRij.replaceChildren(...dagen.map(x => nfDagKnop(x, +x === +dag, () => { dag = x; if (gsm) { zelf = ander = false; } stelTijd(); stel(); }))); snel.replaceChildren(...[25, 40, 60, 90].map(n => chip(duurKort(n), n === min, () => { min = n; st.zet(n); stelTijd(); stel(); }))); deelRij.replaceChildren(...delen.map(x => chip(x.naam, x.id === deel_, () => { deel_ = x.id; stel(); })));
    if (gsm) { const l = vrijeMomenten(dag, min, blok?.id, eigen0?.dag === +dag ? eigen0.m : null), ch = (naam, aan_, f) => { const k = knop(aan_ ? 'aan' : '', f, naam); k.setAttribute('aria-pressed', aan_); return k; }; U.hidden = !ander && l.length > 0; if (!l.includes(m0()) && l.length) ander || !zelf ? 0 : ander = true; U.hidden = !ander && l.length > 0; vrij.replaceChildren(...l.map(m => ch(klok(m), !ander && m === m0(), () => { zelf = true; ander = false; uur_ = tijd.value = klok(m); U.nfGoed?.(); stel(); })), ch('Ander', ander || !l.length, () => { ander = true; stel(); tijd.focus?.(); })); V.querySelector('.nfnaam').textContent = l.length ? 'Vrije momenten' : 'Geen vrij moment die dag'; knopTekst(); }
    const b = uur_ ? bezetOp(dag, blok?.id).find(x => m0() < x.tot && m0() + min > x.van) : null; zegt.hidden = !uur_ || gsm && !b; zegt.classList.toggle('let', !!b); zegt.textContent = !uur_ ? '' : b ? `Op dat moment heb je al: ${blokNaam(b.b)}.` : `${hoofd(dagTekst(dag))} van ${uur_} tot ${klok((m0() + min) % 1440)}.`;
  }
  stel();
  vormVenster({ klein: true, kleur: vakVlak(t.vak || t.naam), titel: gsm ? (blok ? leerNaam(blok) : titelTaak(t)) : blok ? 'Leerblok aanpassen' : 'Leren inplannen', sub: (gsm ? [`${t.soort === 'taak' ? 'Toets' : 'Examen'} ${opDagTekst(t.van)}`, vakKaal(t.vak)] : [kortVak(t.vak), titelTaak(t), dagTekst(t.van)]).filter(Boolean).join(', '), inhoud: [delen.length ? nfVeld('Welk deel', deelRij) : null, nfVeld('Welke dag', dagRij), gsm ? V : null, gsm ? U : null, el('div', 'nfveld', el('div', 'nfstap plat_', el('span', 'groei nfnaam', 'Duur'), st), gsm ? null : snel), gsm ? null : U, zegt, gsm && blok ? el('div', 'pgacties', !timer() && isVandaag(blok.van) ? knop('knop stil', () => { nfDicht(); startBlok(blok); }, 'Nu leren') : null, knop('knop stil', () => { nfDicht(); wijzigBlok(blok.id, { af: true }, 'Gemarkeerd als gedaan.'); }, 'Al geleerd'), knop('knop stil', () => { nfDicht(); weg_(blok); }, 'Verwijderen')) : null].filter(Boolean), bewaar: blok ? 'Opslaan' : 'Inplannen',
    opslaan: () => { if (!nfKlopt([U, () => !uur_ ? 'Vul een uur in.' : +new Date(opUur(dag, m0())) + min * 6e4 < Date.now() ? 'Dat uur is al voorbij. Kies een later moment.' : ''])) return false; const van = opUur(dag, m0()); nfDicht(); zetBlokken([...(inst.leerblokken || []).filter(x => x.id !== blok?.id), { id: blok?.id || crypto.randomUUID(), t: t.id, van, min, d: deel_ }], `Leren ${opDagTekst(van)} om ${uur(van)}.`); return false; } });
  knopTekst();
}
function deelVenster(t, x) {
  const was = $('venster').open, l = leerDelen(t); let naam = x?.naam || '', min = x?.min || 30; const veld = nfTekst(naam, { maxLength: 60, placeholder: 'Bv. hoofdstuk 1' }, w => { naam = w; }), terug = () => { nfDicht(); if (was && !(scherm === 'agenda' && beeld() === 'planner')) detailItem(t); }, tips = x ? [] : ['Hoofdstuk ' + (l.length + 1), 'Theorie', 'Oefeningen', 'Woordjes', 'Herhalen'].filter(n => !l.some(q => q.naam === n));
  const N = nfVeld('Leerstof', veld, tips.length ? nfTips(tips, n => { veld.value = naam = n; N.nfGoed?.(); }) : null);
  vormVenster({ klein: true, kleur: vakVlak(t.vak || t.naam), titel: x ? 'Deel aanpassen' : 'Nieuw deel', sub: [kortVak(t.vak), titelTaak(t)].filter(Boolean).join(', '), inhoud: [N, el('div', 'nfstap plat_', el('span', 'groei', 'Duur'), stapper(min, 5, { min: 10, max: 300 }, m => { min = m; }))], bewaar: x ? 'Opslaan' : 'Toevoegen', verwijder: x ? () => { zetDelen(t, l.filter(q => q.id !== x.id)); terug(); } : null,
    opslaan: () => { if (!nfKlopt([N, () => naam.trim() ? '' : 'Vul de leerstof in.'])) return false; const n = naam.trim(); zetDelen(t, x ? l.map(q => q.id === x.id ? { ...q, naam: n, min } : q) : [...l, { id: crypto.randomUUID().slice(0, 8), naam: n, min }]); terug(); return false; } });
}

// ---------- hoe de extensie werkt ----------
function tekenUitleg() {
  const d = $('venster'), vanzelf = d.dataset.vanzelf === '1', stappen = extensie ? [gekoppeld ? 'De extensie is gekoppeld en haalt om de 10 minuten op zolang Chrome geopend is.' : 'De extensie is geïnstalleerd. Klik hieronder op Koppelen.', 'Zorg dat je in Chrome bij Smartschool aangemeld bent.'] : [opGsm() ? 'Open Gradus op je laptop, in Chrome, en installeer de extensie.' : 'Installeer de Gradus-extensie in Chrome.', 'Meld je in Chrome aan bij Smartschool.', 'Ga naar Instellingen, Smartschool, en klik op Koppelen.'];
  vormVenster({ klein: true, kleur: '#D6006F', titel: 'Je gegevens uit Smartschool', sub: laatstOpgehaald ? `Laatst opgehaald ${/^\d/.test(wanneer(laatstOpgehaald)) ? 'om ' : ''}${wanneer(laatstOpgehaald)}` : 'Punten, rooster, taken en berichten', inhoud: [el('ol', 'nfstappen', ...stappen.map((t, i) => el('li', '', el('i', '', String(i + 1)), el('span', '', t)))), vanzelf ? nfSchakel('Niet meer tonen', 'Je vindt dit terug bij Smartschool', uitlegWeg(), v => { delete d.dataset.vuil; try { localStorage.setItem(WEG, v ? '1' : '0'); } catch (_) {} }) : null].filter(Boolean), sluitTekst: 'Sluiten',
    bewaar: extensie ? gekoppeld ? 'Nu ophalen' : 'Koppelen' : 'Naar Smartschool', opslaan: !extensie && scherm === 'profiel' && profielPagina === 'extensie' ? null : () => { if (extensie) gekoppeld ? haalNu() : koppel(); else { nfDicht(); profielVan = scherm === 'profiel' ? profielVan : scherm; gaNaar('profiel'); instelOpen('extensie'); } } });
  d.dataset.uitleg = '1';
}

// ---------- Samen: groep maken, code, toetreden, bestanden bij een taak ----------
function nieuweGroep() {
  let soort = 'groep', naam = ''; const veld = nfTekst('', { maxLength: 60, placeholder: 'Bv. groepswerk fysica' }, w => { naam = w; }), N = nfVeld('Naam', veld), klap = nfKlap(true, N);
  const K = nfKeuzes([['klas', icoonTegel('boek'), 'Klas', 'Voor je hele klas'], ['groep', icoonTegel('M9 11a3 3 0 100-6 3 3 0 000 6M3 20c0-5 12-5 12 0M16 5.500a3 3 0 010 5M17.500 14.500c2.500.5 3.500 2.500 3.500 5'), 'Kleine groep', 'Voor groepswerk of samen leren'], ['prive', icoonTegel('praat'), 'Privéchat', 'Met één persoon']], soort, w => { soort = w; klap.zet(w !== 'prive'); veld.placeholder = w === 'klas' ? 'Bv. 5BTCSW1' : 'Bv. groepswerk fysica'; });
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Nieuwe groep', sub: 'Je krijgt een code om te delen', inhoud: [nfVeld('Voor wie', K), klap], bewaar: 'Groep aanmaken', opslaan: () => !nfKlopt([N, () => soort !== 'prive' && !naam.trim() ? 'Geef je groep een naam.' : '']) ? false : doe(async () => { const { data, error } = await db.rpc('groep_maak', { p_naam: soort === 'prive' ? 'Privéchat' : naam.trim(), p_soort: soort }); if (error) throw error; await laadGroepen(); await laadRecent(); const g = gr.lijst.find(x => x.id === data.id) || data; delete $('venster').dataset.vuil; openGroep(g.id); codeVenster(g, true); }) });
}
function codeVenster(g, nieuw) {
  const tekst = `Neem deel aan "${g.soort === 'prive' ? 'mijn privéchat' : g.naam}" in Gradus met de code ${g.code}.`, deelt = !!navigator.share && !muis();
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: nieuw ? 'Je groep staat klaar' : 'Code van de groep', sub: g.soort === 'prive' ? 'Privéchat' : g.naam, inhoud: [Object.assign(knop('codegroot', e => kopieer(g.code, 'Code gekopieerd.', null), toonCode(g.code)), { ariaLabel: `Code ${g.code}, tik om te kopiëren` }), nfUitleg('Met deze code kan iemand deelnemen via Berichten, Deelnemen met code.')], sluitTekst: nieuw ? 'Naar de groep' : 'Sluiten', bewaar: deelt ? 'Code delen' : 'Code kopiëren', opslaan: () => { if (deelt) navigator.share({ text: tekst }).catch(() => {}); else kopieer(g.code, 'Code gekopieerd.', null); } });
}
function toetreden() {
  const i = el('input', 'nfin codeveld'); Object.assign(i, { type: 'text', maxLength: 9, placeholder: '3F9A 12BC', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false }); i.setAttribute('aria-label', 'Code'); const C = nfVeld('Code', i);
  i.oninput = () => { C.nfGoed?.(); const v = i.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); i.value = v.length > 4 ? v.slice(0, 4) + ' ' + v.slice(4) : v; };
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Deelnemen met code', sub: 'Van wie de groep maakte', inhoud: [C], bewaar: 'Deelnemen', opslaan: () => !nfKlopt([C, () => i.value.replace(/\s/g, '').length < 8 ? 'Een code heeft 8 tekens.' : '']) ? false : doe(async () => { const { data, error } = await db.rpc('groep_toetreden', { p_code: i.value.replace(/\s/g, '') }); if (error) throw error; await laadGroepen(); await laadRecent(); nfDicht(); openGroep(data.id); }) });
  i.focus();
}
function taakBestanden(g, t) {
  const v = el('div', 'nfveld'), toon = () => { const l = (gr.bst || []).filter(b => b.taak_id === t.id); v.replaceChildren(...(l.length ? l.map(b => gbRij(g, b)) : [nfUitleg('Nog geen bestanden bij deze taak.')])); }; toon();
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Bestanden', sub: t.titel, inhoud: [v], sluitTekst: 'Sluiten', bewaar: '+ Bestand', opslaan: () => { kiesBestanden(async f => { await grVoegToe2(g, f, { taak_id: t.id }); toon(); }); } });
}

// ---------- bevestigen ----------
function bevestig(tekst, label, vasthouden) {
  return new Promise(klaar => {
    const slecht = /verwijder|blokkeer|definitief/i.test(tekst), ja = label || (/verlaten/i.test(tekst) ? 'Verlaten' : /blokkeer/i.test(tekst) ? 'Blokkeren' : /verwijder/i.test(tekst) ? 'Verwijderen' : 'Ja'), m = /^(.*?\?)\s*(.*)$/s.exec(tekst), was = document.activeElement;
    const d = el('dialog', 'bevestig'), sluit = r => { d.close(); d.remove(); if (muis()) was?.focus?.({ preventScroll: true }); klaar(r); }, nee = knop('knop stil', () => sluit(false), 'Annuleren'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', m ? m[1] : tekst);
    let ja_ = knop('knop' + (slecht ? ' gevaar' : ''), () => sluit(true), ja);
    if (vasthouden) {
      // Houd ingedrukt om te bevestigen: een balk loopt vol, loslaten zet alles terug.
      ja_ = el('button', 'knop gevaar vasthoud', el('span', 'vul'), el('span', 'tek', 'Houd ingedrukt')); ja_.type = 'button'; ja_.setAttribute('aria-label', `Houd ingedrukt: ${ja.toLowerCase()}`); let t = null; const stop = () => { clearTimeout(t); ja_.classList.remove('bezig'); }, begin_ = () => { ja_.classList.add('bezig'); t = setTimeout(() => { ja_.classList.remove('bezig'); sluit(true); }, 1200); };
      ja_.onpointerdown = e => { e.preventDefault(); begin_(); }; ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ja_.addEventListener(ev, stop)); ja_.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) begin_(); }; ja_.onkeyup = stop; ja_.onclick = e => e.preventDefault(); ja_.oncontextmenu = e => e.preventDefault();
    }
    d.append(...[el('h3', '', m ? m[1] : tekst), m?.[2] && el('p', '', m[2]), el('div', 'bknoppen', nee, ja_)].filter(Boolean)); d.addEventListener('cancel', e => { e.preventDefault(); sluit(false); }); d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sluit(false); } });
    document.body.append(d); const h = d.querySelector('h3'); h.tabIndex = -1; h.autofocus = true; d.showModal(); if (muis()) nee.focus();
  });
}
