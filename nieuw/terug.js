// Terug en vooruit: de knop van je browser, de veeg van je gsm en de pijl in de app doen hetzelfde.
// Elk scherm, vak, gesprek en elke profielpagina is een plek in de geschiedenis, elk open venster een laag erbovenop.
// In de geschiedenis zelf staat enkel een nummer: nooit een naam of een punt. Wat erbij hoort, blijft in dit tabblad en is weg zodra je je afmeldt.
// Wordt vóór app.js geladen: hier staan enkel functies en luisteraars.
const TERUG = 'gradus-terug', metTerug = window.parent === window;
let stapel = null, plekNr = 0, terugWacht = null, terugTijd, oudeStand, terugHerstel = null, pijlBezig = false, lagen = [];
const dichtgaand = new Set(); // vensters die nog uitvloeien

// Waar ben je? Twee keer dezelfde sleutel is dezelfde plek.
function plekSleutel() {
  const s = scherm === 'berichten' ? 'groepen' : scherm, gsm = smal();
  if (s === 'agenda') return 'agenda|' + beeld() + (paneelOpen ? '|paneel' : '');
  if (s === 'punten') return `punten|${vakBeeldNu()}|${vakBeeldNu() === 'overzicht' && !isHoger() && (vakIsOpen() || !gsm) ? gekozenVak : ''}`;
  if (s === 'bestanden') return 'bestanden|' + (detail || !gsm ? [gekozenMap, ...pad].join('/') : '');
  if (s === 'groepen') return 'groepen|' + (gr.open ? gr.open + (gsm && gr.tab === 'leden' ? '|leden' : '') : gr.wacht ? 'wacht' : (scherm === 'berichten' || !gsm) && gekozenBericht && (detail || !gsm) ? 'b' + gekozenBericht : '');
  if (s === 'profiel') return `profiel|${instelNu() || ''}|${gsm && instelVak || ''}`;
  return s;
}
const plekStand = () => ({ scherm, weergave, agBeeld, week, dagNr, maandNr, paneelOpen, gekozenVak, detail, gekozenBericht, gekozenMap, pad: [...pad], open: gr.open, tab: gr.tab, wacht: !!gr.wacht, profielPagina, lijstStand, ...(laatAf ? { instelVak, profielVan } : {}) });
const ROLT = '.lijst,.blijfstaan,.takenlijst,.vakkolommen>*,.mapkolommen>*,.gesprekken';
const leesStand = () => ({ y: schuiver().scrollTop, rol: [...$('scherm').querySelectorAll(ROLT)].map(n => n.scrollTop) });
function zetStand(s) { if (!s) return; $('scherm').querySelectorAll(ROLT).forEach((n, i) => { if (s.rol?.[i]) n.scrollTop = s.rol[i]; }); naarHoogte(s.y || 0); }
const bewaarStapel = () => { if (stapel) try { sessionStorage.setItem(TERUG, JSON.stringify({ wie: gebruiker?.id, l: stapel })); } catch (_) {} };
const plekOnder = n => { while (n > 0 && stapel[n]?.laag) n--; return n; };

// ---------- vensters ----------
const isBlad = n => n.classList.contains('ksblad');
function openLagen() {
  const nu = [...document.querySelectorAll('dialog[open]:not(.bevestig)')].filter(d => d.matches(':modal') && !dichtgaand.has(d)), plus = $('snelplus'), blad = document.querySelector('.ksblad:not(.weg_)');
  if (plus?.classList.contains('open')) nu.push(plus); if (blad) nu.push(blad);
  return lagen = [...lagen.filter(n => nu.includes(n)), ...nu.filter(n => !lagen.includes(n))];
}
// Sluit een venster zoals Escape dat doet, zodat elk venster zijn eigen afscheid houdt.
function sluitLaag(n) {
  if (n.id === 'snelplus') return sluitPlus(); if (isBlad(n)) return n.querySelector('.ksbladweg')?.click();
  dichtgaand.add(n); const e = new Event('cancel', { cancelable: true }); n.dispatchEvent(e); if (!e.defaultPrevented) n.close();
  if (!n.open) return dichtgaand.delete(n);
  const klaar = () => { dichtgaand.delete(n); terugKijk(); }; n.addEventListener('close', klaar, { once: true }); setTimeout(() => { if (n.open && dichtgaand.has(n)) klaar(); }, 1500);
}
function terugKijk() { queueMicrotask(verzoen); }
new MutationObserver(terugKijk).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });

// ---------- bijhouden waar je bent ----------
function schuif_(n) { terugWacht = plekNr + n; clearTimeout(terugTijd); terugTijd = setTimeout(() => { if (terugWacht === null) return; terugWacht = null; plekNr = history.state?.g ?? plekNr; verzoen(); }, 1500); history.go(n); }
function nieuwePlek(e) { stapel.length = ++plekNr; stapel[plekNr] = e; history.pushState({ g: plekNr }, ''); }
const laagVan = n => ({ laag: true, sleutel: n.id === 'venster' ? n._sleutel || '' : '' });
// Vergelijkt wat je ziet met wat er in de geschiedenis staat, en trekt dat gelijk.
function verzoen() {
  if (!stapel || terugWacht !== null || terugHerstel) return;
  const open = openLagen(), k = plekSleutel(), onder = plekOnder(plekNr), hier = stapel[onder], n = plekNr - onder, plek = () => ({ k, s: plekStand(), smal: smal() });
  // Op laptop is Profiel één plek: de onderdelen staan er in de zijbalk naast.
  // Je draaide of verbreedde het scherm, of de laptop koos zelf wat er naast de lijst open staat: nog altijd dezelfde plek.
  const vanzelf = !smal() && k !== hier.k && k.split('|')[0] === hier.k.split('|')[0] && (hier.k.endsWith('|') && k.startsWith(hier.k) || k.startsWith('profiel|') || k.startsWith('groepen|') && performance.now() - (laatsteTik?.t ?? -9999) > 1500);
  if (hier.smal !== smal() || vanzelf) Object.assign(hier, plek());
  if (k === hier.k) {
    hier.s = plekStand(); oudeStand = undefined;
    if (open.length < n) return schuif_(open.length - n);
    open.forEach((d, i) => { if (i >= n) nieuwePlek(laagVan(d)); else stapel[onder + 1 + i] = laagVan(d); });
    return bewaarStapel();
  }
  // Het paneel naast de week sluiten is teruggaan.
  if (!n && onder && hier.k === k + '|paneel' && stapel[onder - 1].k === k) return schuif_(-1);
  if (n > 1) return schuif_(1 - n);
  hier.stand = oudeStand || hier.stand; oudeStand = undefined;
  // Vanuit een venster naar een ander scherm: dat scherm komt in de plaats van het venster.
  if (n) stapel[plekNr] = plek(); else nieuwePlek(plek());
  open.forEach(d => nieuwePlek(laagVan(d))); bewaarStapel();
}
function startStapel() {
  if (!metTerug || !gebruiker || wizard) return; let oud = null; try { oud = JSON.parse(sessionStorage.getItem(TERUG)); } catch (_) {}
  const g = history.state?.g; history.scrollRestoration = 'manual';
  if (oud?.wie === gebruiker.id && oud.l?.[g] && !oud.l[0].laag) { stapel = oud.l; plekNr = g; const e = stapel[plekOnder(g)]; zetPlek(e.s); terugHerstel = e; return; } // de pagina is vernieuwd: je blijft waar je was
  // Onderaan ligt altijd Vandaag. Pas daar ga je met terug uit de app.
  plekNr = 0; stapel = [{ k: 'vandaag', s: { ...plekStand(), scherm: 'vandaag', detail: false, open: null, wacht: false, paneelOpen: null, profielPagina: null }, smal: smal() }]; history.replaceState({ g: 0 }, '');
}
function voorTeken() { if (!stapel) startStapel(); else if (getekend && !terugHerstel) oudeStand ??= leesStand(); }
function naTeken() {
  if (!stapel) return; const e = terugHerstel;
  if (e) { terugHerstel = null; Object.assign(e, { k: plekSleutel(), s: plekStand(), smal: smal() }); zetStand(e.stand); requestAnimationFrame(() => { if (plekOnder(plekNr) === stapel?.indexOf(e)) zetStand(e.stand); }); }
  terugKijk();
}
addEventListener('pagehide', () => { if (!stapel || !geladen || !getekend) return; stapel[plekOnder(plekNr)].stand = leesStand(); bewaarStapel(); });
// Bij afmelden blijft er niets achter waar je naar terug kan.
function wisStapel() { try { sessionStorage.removeItem(TERUG); } catch (_) {} if (!stapel) return; const n = plekNr; stapel = null; plekNr = 0; terugWacht = terugHerstel = null; oudeStand = undefined; lagen = []; if (n) history.go(-n); }

// ---------- terug en vooruit ----------
function zetPlek(s) {
  ({ scherm, weergave, agBeeld, week, dagNr, maandNr, paneelOpen, gekozenVak, detail, gekozenBericht, gekozenMap, profielPagina, lijstStand } = s); pad = [...s.pad]; zoek = ''; lesOpen = null; schuif = 0;
  if (laatAf && 'instelVak' in s) { instelVak = s.instelVak; profielVan = s.profielVan; }
  samenBinnen = true; gr.wacht = s.wacht; const g = s.open && s.open !== gr.open && gr.lijst.find(x => x.id === s.open);
  if (g) { gr.open = gr.laatst = s.open; gr.berichten = gr.bewaard?.[s.open] || []; bstUit(s.open); gr.vak = null; gr.vanaf = nieuwIn(g) ? gelezenTot(s.open) : 0; grPlan.klaar = false; } else gr.open = s.open;
  gr.tab = s.tab || 'chat';
}
addEventListener('popstate', e => {
  if (!stapel) return; const g = e.state?.g; pijlBezig = false;
  if (g === undefined) return history.replaceState({ g: plekNr }, ''); // een # in het adres, niet van ons
  if (terugWacht !== null) { terugWacht = null; clearTimeout(terugTijd); plekNr = g; bewaarStapel(); return verzoen(); }
  if (g === plekNr) return;
  const was = plekNr, onder = plekOnder(was), open = openLagen(), vraag = document.querySelector('dialog.bevestig[open]');
  if (vraag) { schuif_(was - g); return void vraag.dispatchEvent(new Event('cancel', { cancelable: true })); } // terug op de vraag is Annuleer
  for (let i = open.length - 1; i >= 0 && onder + 1 + i > g; i--) {
    if (vuil(open[i])) { schuif_(was - g); return void sluitRustig(open[i]); } // half ingevuld: eerst vragen
    sluitLaag(open[i]);
  }
  sluitPop(); const doel = stapel[g]; if (!doel) return history.go(-1);
  if (stapel[onder] && getekend) stapel[onder].stand = leesStand();
  plekNr = g; const plek = stapel[plekOnder(g)];
  if (plek !== stapel[onder] || plek.k !== plekSleutel()) { zetPlek(plek.s); terugHerstel = plek; teken(); }
  if (doel.laag && g > was) {
    // Vooruit naar een venster: een toets, taak of punt gaat weer open. Een formulier niet, dan slaan we het over.
    const n = doel.sleutel && [...document.querySelectorAll('#scherm [data-open]')].find(x => x.dataset.open === doel.sleutel);
    if (n?._open) n._open(); else return history.go(stapel[g + 1] ? 1 : -1);
  }
  bewaarStapel(); terugKijk();
});
// De pijl in de app. Is er niets om naar terug te gaan, dan doet hij wat er bij dat scherm hoort.
function terugStap(anders) {
  if (!stapel || !plekNr) return anders(); if (pijlBezig || terugWacht !== null) return;
  pijlBezig = true; setTimeout(() => { pijlBezig = false; }, 800); history.back();
}
// Terug in de zijbalk van Profiel gaat in één keer uit Profiel, hoeveel onderdelen je ook bekeek.
function uitProfiel() {
  if (!stapel) return gaNaar(profielVan); if (pijlBezig || terugWacht !== null) return; let n = plekNr; while (n >= 0 && (stapel[n].laag || stapel[n].k.startsWith('profiel|'))) n--;
  if (n < 0) return gaNaar(profielVan); pijlBezig = true; setTimeout(() => { pijlBezig = false; }, 800); history.go(n - plekNr);
}
