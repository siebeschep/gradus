// Focus, streak, aftellers, notities en de schakelaars van de beheerder.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- schakelaars en onderhoud ----------
const FUNCTIES = { punten: 'Punten', agenda: 'Agenda', berichten: 'Berichten', groepen: 'Groepen en chat', vakken: 'Vakken en bestanden', focus: 'Focustimer', streak: 'Streak', aftellen: 'Aftellers', notities: 'Notities', grafieken: 'Grafieken', doelen: 'Doelen en waarschuwingen', halen: 'Benodigd punt', melden: 'Fout melden', meldingen: 'Meldingen', examens: 'Examenmodus', boekentas: 'Boekentas' };

// Eigen bevestigingsvenster in plaats van het venster van de browser.
var schakel = [], onderhoud = { aan: false, tekst: '' }, activiteit = [], notities = [];

// Het meest persoonlijke wint: gebruiker, dan niveau, dan iedereen.
function stand(f) {
  const niveau = inst.niveau || 'secundair', wie = BEKIJK || gebruiker?.id;
  const zoek_ = (bereik, doel) => schakel.find(s => s.functie === f && s.bereik === bereik && (bereik === 'iedereen' || s.doel === doel))?.stand;
  return zoek_('gebruiker', wie) || zoek_('niveau', niveau) || zoek_('iedereen') || 'aan';
}
const aan = f => stand(f) === 'aan';
const binnenkort = f => el('section', 'kaart binnenkort', el('h3', '', FUNCTIES[f]), el('p', 'mut', 'Binnenkort beschikbaar.'));
// Aan: het onderdeel zelf. Grijs: "binnenkort". Weg: niets.
const onderdeel = (f, maak) => aan(f) ? maak() : stand(f) === 'grijs' ? binnenkort(f) : null;

async function laadExtra() {
  const veilig_ = async vraag => { const r = await vraag; return r.error || !Array.isArray(r.data) ? null : r.data; };
  const [s, i] = await Promise.all([veilig_(db.from('schakelaars').select('bereik,doel,functie,stand')), db.from('app_info').select('onderhoud,onderhoud_tekst').maybeSingle()]);
  if (s) schakel = s;
  if (!i.error) onderhoud = { aan: !!i.data?.onderhoud, tekst: i.data?.onderhoud_tekst || '' };
  // Notities en studietijd zijn van de leerling alleen: ook in de beheerweergave niet.
  if (BEKIJK) { activiteit = []; notities = []; return; }
  await bewaarWachtrij();
  const [a, n] = await Promise.all([
    veilig_(db.from('activiteit').select('id,soort,begon,dag,seconden,vak,titel,item_id').order('begon', { ascending: false }).limit(3000)),
    veilig_(db.from('notities').select('id,vak_id,titel,tekst,bijgewerkt').order('bijgewerkt', { ascending: false }).limit(1000))]);
  if (a) neemActiviteit(a);
  if (n) notities = n;
}
// Wat hier nog in de wachtrij staat, hoort er ook bij.
function neemActiviteit(a) { const w = (bewaard(WACHTRIJ) || []).filter(x => x.user_id === gebruiker?.id), weg = new Set(w.map(x => x.weg)); activiteit = [...w.filter(x => !x.weg && !a.some(y => y.id === x.id)), ...a.filter(x => !(x.soort === 'taak' && weg.has(x.item_id)))]; }

function tekenOnderhoud() {
  const vak = $('onderhoud'), actief = onderhoud.aan && !!gebruiker && !BEKIJK;
  vak.hidden = !actief || beheerder;
  $('onderhoudtekst').textContent = onderhoud.tekst || 'We werken aan Gradus. Kom straks even terug.';
  $('onderhoudmelding').hidden = !(actief && beheerder); balkKleur();
}

// ---------- focustimer ----------
const TIMER = 'gradus-timer', WACHTRIJ = 'gradus-sessies';
const bewaard = sleutel => { try { return JSON.parse(localStorage.getItem(sleutel)); } catch (_) { return null; } };
const zetBewaard = (sleutel, w) => { try { w === null ? localStorage.removeItem(sleutel) : localStorage.setItem(sleutel, JSON.stringify(w)); } catch (_) {} };
let timerGeheugen, timerTik, geluidBron;
const timer = () => timerGeheugen !== undefined ? timerGeheugen : (timerGeheugen = bewaard(TIMER));
const zetTimer = t => { timerGeheugen = t; zetBewaard(TIMER, t); };
const keuzeFocus = () => ({ modus: 'vrij', minuten: 25, voor: '', ...bewaard('gradus-focuskeuze') });
const zetKeuze = w => zetBewaard('gradus-focuskeuze', { ...keuzeFocus(), ...w });
const verstreken = t => t.verzameld + (t.sinds ? (Date.now() - t.sinds) / 1000 : 0);
const stopklok = s => { s = Math.max(0, Math.round(s)); const u = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (u ? u + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s % 60).padStart(2, '0'); };
const dagSleutel = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// Waarvoor leer je: een open taak of toets, of gewoon een vak.
function voorKeuzes() {
  const vandaag = dag0(new Date()), grens = new Date(+vandaag + 45 * 864e5);
  const taken = aan('agenda') ? agenda().filter(e => e.soort === 'taak' && !e.klaar && dag0(e.van) >= vandaag && dag0(e.van) < grens).slice(0, 40) : [];
  const vakken = [...new Set([...mijnVakken().map(v => v.naam), ...lijst('punt').map(p => p.vak), ...taken.map(t => t.vak)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  return [...taken.map(t => ({ sleutel: 't:' + t.id, groep: 'Taken en toetsen', naam: `${kort(t.van)} · ${[t.vak, t.naam].filter(Boolean).join(' · ') || 'Taak'}`, vak: t.vak || '', titel: t.naam || 'Taak', item_id: t.id })),
    ...vakken.map(v => ({ sleutel: 'v:' + v, groep: 'Vakken', naam: v, vak: v, titel: '', item_id: '' }))];
}

function geluidKlaar() { try { geluidBron ||= new (window.AudioContext || window.webkitAudioContext)(); geluidBron.resume(); } catch (_) {} }
function piep() {
  if (bewaard('gradus-stil') || !geluidBron) return;
  [0, .28, .56].forEach((t, i) => {
    const o = geluidBron.createOscillator(), g = geluidBron.createGain(), nu = geluidBron.currentTime + t;
    o.frequency.value = [660, 784, 988][i];
    g.gain.setValueAtTime(.0001, nu); g.gain.exponentialRampToValueAtTime(.25, nu + .02); g.gain.exponentialRampToValueAtTime(.0001, nu + .25);
    o.connect(g).connect(geluidBron.destination); o.start(nu); o.stop(nu + .26);
  });
}

function startTimer(fase = 'werk') {
  const k = keuzeFocus(), voor = focusVoor();
  const duur = k.modus === 'stopwatch' ? 0 : fase === 'pauze' ? 5 * 60 : (k.modus === 'pomodoro' ? 25 : k.minuten) * 60;
  geluidKlaar();
  zetTimer({ id: crypto.randomUUID(), wie: gebruiker.id, modus: k.modus, fase, duur, verzameld: 0, sinds: Date.now(), begon: new Date().toISOString(), voor: voor ? { vak: voor.vak, titel: voor.titel, item_id: voor.item_id } : { vak: '', titel: '', item_id: '' } });
  focusOpen(); loopTimer(); naGolf(teken); // het scherm erachter verandert pas als je het niet meer ziet
}
function pauzeer() {
  const t = timer(); if (!t) return;
  geluidKlaar();
  zetTimer(t.sinds ? { ...t, verzameld: verstreken(t), sinds: null } : { ...t, sinds: Date.now() });
  focusVers(); loopTimer(); teken();
}
async function stopTimer(vanzelf = false) {
  const t = timer(); if (!t) return;
  zetTimer(null); clearInterval(timerTik); loopTimer();
  // Een vergeten stopwatch telt hoogstens 6 uur.
  const sec = Math.round(Math.min(verstreken(t), t.duur || 6 * 3600));
  if (t.fase === 'werk' && sec >= 60 && t.wie === gebruiker?.id) {
    const rij = { id: t.id, soort: 'focus', begon: t.begon, dag: dagSleutel(t.begon), seconden: sec, ...t.voor };
    activiteit.unshift(rij);
    inWachtrij(rij);
    if (vanzelf) piep(); focusKlaar(t, sec); teken(); await bewaarWachtrij(); return;
  }
  if (vanzelf) { piep(); focusKlaar(t, sec); } else { focusDicht(); if (t.fase === 'werk') toast('Sessies korter dan 1 minuut worden niet opgeslagen.'); }
  teken();
}
// Wat niet bewaard raakte (geen internet), gaat later alsnog mee: studietijd en afgevinkte taken.
let wachtrijLoopt = null, wachtrijNog = false;
async function bewaarWachtrij() {
  if (wachtrijLoopt) { wachtrijNog = true; return wachtrijLoopt; } if (!gebruiker) return; let klaar; wachtrijLoopt = new Promise(r => { klaar = r; }); const ik = gebruiker.id;
  try {
    for (const r of bewaard(WACHTRIJ) || []) {
      if (r.user_id !== ik || gebruiker?.id !== ik) continue;
      // Intussen weer uitgevinkt of al verstuurd: dan staat het niet meer in de wachtrij.
      if (!(bewaard(WACHTRIJ) || []).some(x => x.id === r.id)) continue;
      try { const { error } = r.weg ? await db.from('activiteit').delete().eq('soort', 'taak').eq('item_id', r.weg) : await db.from('activiteit').insert(r); if (error && !/duplicate|maximum/i.test(error.message)) continue; } catch (_) { continue; }
      const over = (bewaard(WACHTRIJ) || []).filter(x => x.id !== r.id); zetBewaard(WACHTRIJ, over.length ? over : null);
    }
  } finally { wachtrijLoopt = null; klaar(); } if (wachtrijNog) { wachtrijNog = false; await bewaarWachtrij(); }
}
const inWachtrij = (r, zonder = () => false) => zetBewaard(WACHTRIJ, [...(bewaard(WACHTRIJ) || []).filter(x => !zonder(x)), { ...r, user_id: gebruiker.id }]);
function loopTimer() {
  clearInterval(timerTik);
  const tik = () => {
    const t = timer(), pil = $('timerpil');
    if (!t || !gebruiker || t.wie !== gebruiker.id || BEKIJK || !aan('focus')) { pil.hidden = true; focusTitel(''); return; }
    const nu = verstreken(t);
    if (t.duur ? nu >= t.duur : nu >= 6 * 3600) return stopTimer(true);
    const tekst = stopklok(t.duur ? t.duur - nu : nu);
    pil.hidden = scherm === 'focus'; focusTik(t, nu, tekst); zegNaam(pil, 'open de focustimer');
    if (!pil.lastElementChild || pil.dataset.loopt !== String(!!t.sinds)) { pil.dataset.loopt = !!t.sinds; pil.replaceChildren(ikoon(t.sinds ? 'M12 7a7 7 0 100 14 7 7 0 000-14M12 10v4l2 2M10 3h4' : 'M9 6v12M15 6v12'), el('span')); }
    pil.lastElementChild.textContent = tekst;
  };
  tik();
  if (timer()?.sinds) timerTik = setInterval(tik, 500);
}

// ---------- streak en studietijd ----------
const actieveDagen = () => {
  const sec = new Map(), dagen = new Set();
  for (const a of activiteit) if (a.soort === 'taak') dagen.add(a.dag); else sec.set(a.dag, (sec.get(a.dag) || 0) + a.seconden);
  for (const [d, s] of sec) if (s >= 15 * 60) dagen.add(d);
  return dagen;
};
const geleerdVoor = id => activiteit.filter(a => a.soort === 'focus' && a.item_id === id).reduce((a, x) => a + x.seconden, 0);
// Een afgevinkte taak telt mee voor je streak.
async function noteerTaak(t, klaar) {
  if (BEKIJK || !gebruiker) return;
  if (!klaar) {
    activiteit = activiteit.filter(a => !(a.soort === 'taak' && a.item_id === t.id));
    inWachtrij({ id: 'weg-' + t.id, weg: t.id }, x => x.weg === t.id || x.soort === 'taak' && x.item_id === t.id);
  } else if (!activiteit.some(a => a.soort === 'taak' && a.item_id === t.id)) {
    const rij = { id: crypto.randomUUID(), soort: 'taak', begon: new Date().toISOString(), dag: dagSleutel(new Date()), seconden: 0, vak: t.vak || '', titel: (t.naam || '').slice(0, 300), item_id: t.id };
    activiteit.unshift(rij); inWachtrij(rij, x => x.weg === t.id);
  } else return;
  await bewaarWachtrij();
}

// ---------- aftellers ----------
function aftelLijst() {
  const vandaag = dag0(new Date()), p = examenNu(), bijExamens = new Set(p ? examenLijst(p).flatMap(e => e.leden) : []);
  const komend = agenda().filter(e => dag0(e.van) > vandaag && !bijExamens.has(e.id)); // examens staan al in hun eigen blok
  const vakantie = [], gezien = new Set(), eigenBlok = !(inst.vandaag?.uit || []).includes('vakantie');
  for (const e of eigenBlok ? [] : komend) { const n = (e.naam || e.vak || '').trim(); if (e.soort !== 'les' && /vakantie|verlof|vrijaf/i.test(n) && !gezien.has(n.toLowerCase())) { gezien.add(n.toLowerCase()); vakantie.push({ naam: n, datum: e.van }); } }
  const toetsen = komend.filter(e => e.soort === 'taak' && !e.klaar && (/toets|examen/i.test(e.type || '') || /examen|proefwerk|herhalingstoets|grote toets|\bexam\b/i.test(e.naam || '')))
    .slice(0, 3).map(e => ({ naam: [e.vak, e.naam].filter(Boolean).join(' · ') || 'Toets', datum: e.van }));
  const eigen = (inst.aftellers || []).filter(a => dag0(a.datum + 'T00:00') >= vandaag).map(a => ({ naam: a.naam, datum: a.datum + 'T00:00', id: a.id }));
  return [...vakantie.slice(0, 2), ...toetsen, ...eigen].sort((a, b) => new Date(a.datum) - new Date(b.datum));
}

// ---------- notities ----------
let katexKlaar;
function laadKatex() {
  return katexKlaar ||= new Promise((ok, mis) => {
    const css = Object.assign(el('link'), { rel: 'stylesheet', href: '../katex/katex.min.css' });
    const js = Object.assign(el('script'), { src: '../katex/katex.min.js', onload: ok, onerror: () => { katexKlaar = null; mis(); } });
    document.head.append(css, js);
  });
}
// Tekst met $formules$. Alles gaat als tekst de pagina in; enkel KaTeX maakt er opmaak van.
function metFormules(tekst) {
  const span = el('span');
  tekst.split(/(\$[^$\n]+\$)/).forEach(deel => {
    if (!/^\$[^$\n]+\$$/.test(deel)) return deel && span.append(deel);
    const f = el('span', 'formule', deel);
    span.append(f);
    laadKatex().then(() => katex.render(deel.slice(1, -1), f, { throwOnError: false, trust: false, maxExpand: 100 })).catch(() => {});
  });
  return span;
}
// "- " is een opsomming, "[ ] " en "[x] " zijn vakjes om af te vinken.
function toonTekst(tekst, vink) {
  const uit = el('div', 'notitietekst');
  let lijst_ = null;
  tekst.split('\n').forEach((regel, nr) => {
    const vak = /^\s*\[( |x|X)?\]\s?(.*)$/.exec(regel), punt = /^\s*[-•]\s+(.*)$/.exec(regel);
    if (punt) { if (!lijst_) uit.append(lijst_ = el('ul')); lijst_.append(el('li', '', metFormules(punt[1]))); return; }
    lijst_ = null;
    if (vak) {
      const c = el('input'); Object.assign(c, { type: 'checkbox', checked: /x/i.test(vak[1] || ''), disabled: !vink });
      c.onchange = () => vink(nr, c.checked);
      uit.append(el('label', 'keuze' + (c.checked ? ' af' : ''), c, metFormules(vak[2])));
    } else uit.append(regel.trim() ? el('p', '', metFormules(regel)) : el('br'));
  });
  return uit;
}
async function kleineFoto(bestand) {
  const beeld = await createImageBitmap(bestand);
  for (const [zijde, kwaliteit] of [[1600, .82], [1400, .75], [1100, .7], [800, .65]]) {
    const f = Math.min(1, zijde / Math.max(beeld.width, beeld.height)), c = el('canvas');
    c.width = Math.round(beeld.width * f); c.height = Math.round(beeld.height * f);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(beeld, 0, 0, c.width, c.height);
    const uit = c.toDataURL('image/jpeg', kwaliteit);
    if (uit.length <= 700000) return uit;
  }
  throw new Error('Deze foto is te groot. Kies een kleinere.');
}
const notitiesVan = vakId => notities.filter(n => n.vak_id === vakId);
function notitieBlok(vak) {
  if (BEKIJK) return null;
  return onderdeel('notities', () => {
    const l = notitiesVan(vak.id).sort((a, b) => new Date(b.bijgewerkt) - new Date(a.bijgewerkt)), kaal = t => t.replace(/\$|\[[ x]?\]|^\s*[-•]\s+/gim, '').replace(/\\(cdot|geq|leq|Delta|frac|sqrt)\b/g, ' ').replace(/[{}]/g, '').split('\n').map(x => x.trim()).filter(Boolean).join(', ').slice(0, 90);
    const n_ = deel('Notities', knop('deelknop', () => bewerkNotitie(vak, null), '+ Notitie'), ...(l.length ? l.map(n => rij_(icoonTegel('potlood', 'zacht'), n.titel || kaal(n.tekst) || 'Zonder titel', n.titel && kaal(n.tekst) || dagMaand(n.bijgewerkt), null, () => bekijkNotitie(vak, n))) : [el('p', 'glegetekst', 'Schrijf hier je samenvatting, formules of wat je moet onthouden.')])); n_.classList.add('notities'); return n_;
  });
}
async function fotosVan(id) {
  const { data, error } = await db.from('notitie_fotos').select('id,data').eq('notitie_id', id).order('gemaakt');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}
async function schrijfNotitie(n, nieuw) {
  const rij = { vak_id: n.vak_id, titel: n.titel, tekst: n.tekst, bijgewerkt: new Date().toISOString() };
  const { error } = nieuw ? await db.from('notities').insert({ id: n.id, ...rij }) : await db.from('notities').update(rij).eq('id', n.id);
  if (error) throw new Error(error.message);
  notities = [{ id: n.id, ...rij }, ...notities.filter(x => x.id !== n.id)];
}
