// Samen: groepen, chat en de berichten van Smartschool op één plek.
// Laptop: lijst, gesprek en paneel naast elkaar. Gsm: lijst, en een gesprek dat het hele scherm vult.
let samenToon = 'alles', samenPaneel = 'plan', samenMeer = 40;
const metGroepen = () => zichtbaar('groepen') && aan('groepen') && !BEKIJK, metSchool = () => zichtbaar('berichten') && aan('berichten');
const isSamen = () => plekVan(scherm) === 'samen';
const schoolLijst = () => perTik('schoollijst', () => metSchool() ? lijst('bericht').slice().sort((a, b) => (b.datum || '').localeCompare(a.datum || '')) : []);
const opTijd = d => d ? new Date(String(d).replace(' ', 'T')) : null;
const uurVan = d => new Date(d).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
function wanneerKort(d) {
  const x = opTijd(d); if (!x || isNaN(x)) return '';
  const n = -inDagen(x); return n <= 0 ? uurVan(x) : n === 1 ? 'gisteren' : x.toLocaleDateString('nl-BE', n < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }).replace(/\./g, '');
}

// ---------- wie en wat: rondjes met letters ----------
const naamVan = u => u === gr.ik ? 'jij' : gr.namen[u] || 'Iemand';
function persoon(u, klas = '') {
  if (u !== gr.ik) { const r = rondje(gr.namen[u] || '?'); r.className += ' ' + klas; r.dataset.tip = gr.namen[u] || 'Iemand'; return r; }
  const r = el('span', 'vt grijs rond_ ' + klas); r.dataset.l = (inst.naam || gr.namen[u] || 'J').trim()[0].toUpperCase(); r.setAttribute('aria-hidden', 'true'); r.dataset.tip = 'Jij'; return r;
}
function groepRond(g, klas = '') {
  if (g.soort === 'prive') return persoon((gr.leden[g.id] || []).find(x => x.user_id !== gr.ik)?.user_id, klas);
  const kaal = g.naam.replace(/\b(groepswerk|groepje|groep|project|klas)\b/gi, '').replace(/[^\p{L}\p{N}]/gu, '') || g.naam;
  const n = el('span', 'vt om rond_ ' + klas); n.dataset.l = kaal[0].toUpperCase() + (kaal[1] || ''); n.setAttribute('aria-hidden', 'true'); return vakKleur(n, g.naam);
}
const ledenTekst = (g, max = 4) => { if (g.soort === 'prive' && (gr.leden[g.id] || []).length > 1) return 'Privéchat'; const l = (gr.leden[g.id] || []).map(x => x.user_id).sort((a, b) => (a === gr.ik) - (b === gr.ik)); if (l.length < 2) return 'Enkel jij, deel de code'; const n = l.map(u => naamVan(u).split(' ')[0]); return n.length > max ? `${n.slice(0, max - 1).join(', ')} en nog ${n.length - max + 1}` : `${n.slice(0, -1).join(', ')} en ${n.at(-1)}`; };

// ---------- wat is er nieuw ----------
const gelezenTot = g => Number(inst.chatgelezen?.[g]) || 0;
const nieuwIn = g => g.id in (inst.chatgelezen || {}) ? (gr.recent || []).filter(b => b.groep_id === g.id && b.user_id !== gr.ik && b.id > gelezenTot(g.id)).length : 0;
const nieuwInGroepen = () => metGroepen() && gr.geladen ? gr.lijst.filter(g => !grMij(g)?.stil).reduce((n, g) => n + nieuwIn(g), 0) : 0;
const nieuweVragen = () => metGroepen() && gr.geladen ? gr.lijst.filter(g => !grMij(g)?.stil).reduce((n, g) => n + vragenVan(g).length, 0) : 0;
const nieuwSamen = () => ongelezenBerichten().length + nieuwInGroepen() + nieuweVragen();
// Aan de anderen doorgeven wat hier aankwam en wat je zag. Dat laatste kan je uitzetten; je eigen teller blijft dan gewoon werken.
const toontGezien = () => inst.leesbevestiging !== false;
let standWacht = {}, standTijd;
function meldStand(id, soort, tot) {
  const ik = grMij({ id }), s = standWacht[id] ||= {}; if (BEKIJK || !ik || !tot || soort === 'l' && !toontGezien() || tot <= Math.max(Number(ik[soort === 'l' ? 'gelezen_tot' : 'ontvangen_tot']) || 0, s[soort] || 0)) return;
  s[soort] = tot; clearTimeout(standTijd);
  standTijd = setTimeout(async () => {
    const w = Object.entries(standWacht).filter(([, x]) => x.o || x.l).map(([g, x]) => ({ g, o: x.o || 0, l: x.l || 0 })); standWacht = {}; if (!w.length) return;
    const { error } = await db.rpc('chat_stand', { p: w }); if (error) return;
    for (const x of w) { const i = grMij({ id: x.g }); if (i) { i.ontvangen_tot = Math.max(i.ontvangen_tot || 0, x.o, x.l); i.gelezen_tot = Math.max(i.gelezen_tot || 0, x.l); } }
  }, 500);
}
// Wat weten we van je bericht: wie zag het, bij wie kwam het aan?
function berichtStand(g, id) {
  const l = (gr.leden[g.id] || []).filter(x => x.user_id !== gr.ik), gezien = l.filter(x => Number(x.gelezen_tot) >= id), aan_ = l.filter(x => !gezien.includes(x) && Number(x.ontvangen_tot) >= id);
  return { alle: l, gezien, aan: aan_, niet: l.filter(x => !gezien.includes(x) && !aan_.includes(x)) };
}
function standTekst(g, b, laatste) {
  if (b.wacht) return 'Versturen...'; const s = berichtStand(g, b.id), n = s.gezien.length; if (!s.alle.length) return '';
  if (g.soort === 'prive' || s.alle.length === 1) return n ? 'Gezien' + (laatste && s.gezien[0].gelezen_op ? ' ' + wanneerKort(s.gezien[0].gelezen_op) : '') : s.aan.length ? 'Afgeleverd' : 'Verstuurd';
  if (n === s.alle.length) return 'Gezien door iedereen'; const wie = s.gezien.map(x => (gr.namen[x.user_id] || 'Iemand').split(' ')[0]);
  return n > 2 ? `Gezien door ${n} van de ${s.alle.length}` : n ? 'Gezien door ' + wie.join(' en ') : s.aan.length ? 'Afgeleverd' : 'Verstuurd';
}
function standVenster(g, b) {
  const s = berichtStand(g, b.id), op = l => l.slice().sort((x, y) => (gr.namen[x.user_id] || '').localeCompare(gr.namen[y.user_id] || '', 'nl'));
  const groep = (t, l) => l.length ? el('section', 'deel', el('div', 'deelkop', el('h3', '', t), el('span', '', String(l.length))), ...op(l).map(x => el('div', 'glid', persoon(x.user_id), el('b', 'groei', gr.namen[x.user_id] || 'Iemand')))) : null;
  vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Je bericht', sub: b.tekst === '📎' ? 'Bestand' : b.tekst.slice(0, 60) + (b.tekst.length > 60 ? '...' : ''), inhoud: [groep('Gezien', s.gezien), groep('Afgeleverd', s.aan), groep('Nog niet afgeleverd', s.niet), nfUitleg('Iemand kan "gezien" uitzetten. Dan blijft het op afgeleverd staan.')].filter(Boolean), sluitTekst: 'Sluiten' });
}
async function laadStand() {
  const { data } = await db.from('groep_leden').select('groep_id,user_id,ontvangen_tot,gelezen_tot,gelezen_op'); if (!data) return;
  for (const x of data) { const l = (gr.leden[x.groep_id] || []).find(y => y.user_id === x.user_id); if (l) Object.assign(l, x); }
}
function zetGelezen(id, tot) {
  if (BEKIJK || !id || !tot || id in (inst.chatgelezen || {}) && gelezenTot(id) >= tot) return;
  inst.chatgelezen = { ...inst.chatgelezen, [id]: tot };
  bewaarStraks('chatgelezen');
}
async function laadRecent() {
  const mijn = gr;
  const { data, error } = !gr.lijst.length ? { data: [] } : await db.from('berichten').select('id,groep_id,user_id,tekst,aangemaakt,verwijderd').in('groep_id', gr.lijst.map(g => g.id)).eq('verwijderd', false).order('id', { ascending: false }).limit(400);
  if (gr !== mijn) return; if (error) throw new Error(error.message);
  gr.recent = data.filter(b => !b.verwijderd).sort((a, b) => b.id - a.id);
  for (const g of gr.lijst) meldStand(g.id, 'o', laatsteVan(g)?.id);
  // Een groep die je hier voor het eerst ziet, begint als gelezen: geen teller voor oude berichten.
  for (const g of gr.lijst) if (!(g.id in (inst.chatgelezen || {}))) zetGelezen(g.id, laatsteVan(g)?.id || 1);
}
const laatsteVan = g => (gr.recent || []).find(b => b.groep_id === g.id);
const groepenOpTijd = () => gr.lijst.slice().sort((a, b) => (laatsteVan(b)?.id || 0) - (laatsteVan(a)?.id || 0));
// Loopt op de achtergrond, zodat de teller in het menu klopt en Samen meteen gevuld is.
let samenBezig = null;
function laadSamen(opnieuw) {
  if (!metGroepen()) return Promise.resolve();
  return samenBezig ||= (async () => {
    // Eerst je instellingen binnen: daar staat tot waar je gelezen hebt.
    for (let i = 0; !geladen && i < 150; i++) await new Promise(r => setTimeout(r, 100));
    const foto = () => JSON.stringify([gr.geladen, gr.recent, gr.lijst, gr.leden, gr.namen, gr.vragen, gr.fout, inst.chatgelezen]), was = foto();
    const wie_ = gebruiker?.id, mijn = gr; try { if (!gr.geladen || opnieuw || gr.ik !== wie_) await laadGroepen(); await laadRecent(); gr.fout = ''; luister(); }
    catch (e) { if (gr === mijn) gr.fout = gewoneTaal(e.message || 'Geen verbinding.'); }
    finally { if (gr === mijn) samenBezig = null; }
    if (gr !== mijn) return; // intussen een ander account
    if (foto() === was && !opnieuw) return; // niets nieuws: dan blijft alles staan
    if (isSamen()) verversSamen(); else menu();
  })();
}
// Eén verbinding voor alle groepen: nieuwe berichten en bestanden komen vanzelf binnen.
function luister() {
  if (gr.kanaal) return;
  const straks = (() => { let t; return f => { clearTimeout(t); t = setTimeout(f, 120); }; })();
  gr.kanaal = db.channel('samen').on('postgres_changes', { event: '*', schema: 'public', table: 'berichten' }, () => straks(async () => {
    await Promise.all([laadRecent().catch(() => {}), laadStand().catch(() => {})]); if (gr.open) await laadBerichten(gr.open).catch(() => {}); if (isSamen()) verversSamen(); else menu();
  })).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'groep_leden' }, p => {
    const x = p.new, l = x && (gr.leden[x.groep_id] || []).find(y => y.user_id === x.user_id); if (!l || x.user_id === gr.ik) return;
    l.ontvangen_tot = x.ontvangen_tot; l.gelezen_tot = x.gelezen_tot; l.gelezen_op = x.gelezen_op; if (gr.open === x.groep_id) gr.vak?.stand();
  }).on('postgres_changes', { event: '*', schema: 'public', table: 'klas_aanvragen' }, p => straks(async () => {
    // Iemand vraagt toegang, of een klasgenoot besliste over jou.
    const binnen = p.new?.user_id === gr.ik && p.new.status === 'toegelaten', stond = gr.wacht; await laadGroepen(); await laadRecent().catch(() => {}); gr.vak?.vraagt?.();
    if (binnen) { gr.wacht = false; if (stond && isSamen()) openGroep(p.new.groep_id); toast(`Je bent nu lid van ${p.new.klas}.`, stond && isSamen() ? null : () => openGroep(p.new.groep_id), 'Open'); } if (isSamen()) verversSamen(); else menu();
  })).on('postgres_changes', { event: '*', schema: 'public', table: 'groep_bestanden' }, () => { if (gr.open) laadBestanden(gr.open).then(() => isSamen() && verversSamen(), () => {}); }).subscribe();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && geladen && gr.geladen) { laadStand().then(() => gr.vak?.stand(), () => {}); laadSamen(); if (gr.open && isSamen()) laadBerichten(gr.open).then(() => gr.vak?.vul(), () => {}); } });

// ---------- kiezen wat open staat ----------
const bstUit = id => { const l = gr.bstBewaard?.[id]; gr.bst = l || []; gr.bstG = l ? id : null; };
// Laptop: kom je in Samen, dan staat het nieuwste ongelezen gesprek of bericht open. Koos je zelf iets, dan blijft dat open.
function samenBinnen_() {
  if (samenBinnen || smal() || metGroepen() && !gr.geladen && !gr.fout) return; samenBinnen = true;
  const x = samenOrde(metGroepen() && gr.geladen ? gr.lijst : [], schoolLijst()).filter(x => x.vers)[0]; if (!x) return; gr.wacht = false;
  if (x.b) { gekozenBericht = x.b.id; gr.open = null; scherm = 'berichten'; return; }
  scherm = 'groepen'; if (gr.open !== x.g.id) { gr.open = gr.laatst = x.g.id; gr.berichten = gr.bewaard?.[x.g.id] || []; bstUit(x.g.id); gr.vak = null; gr.vanaf = nieuwIn(x.g) ? gelezenTot(x.g.id) : 0; grPlan.klaar = false; }
}
function samenOpen() {
  samenBinnen_();
  if (scherm === 'berichten' && (detail || !smal() && !gr.open)) { const b = schoolLijst().find(x => x.id === gekozenBericht) || (smal() ? null : schoolLijst()[0]); if (b) { gekozenBericht = b.id; return { b }; } }
  if (metGroepen() && gr.geladen) {
    const w = klasStand(), dicht = w && w.s !== 'kaart'; if (!dicht) gr.wacht = false; if (gr.wacht || dicht && !smal() && !gr.lijst.length) return { w };
    const g = gr.lijst.find(x => x.id === gr.open); if (g) return { g };
    if (!smal() && gr.lijst.length) { const k = gr.lijst.find(x => x.id === gr.laatst) || groepenOpTijd()[0]; gr.open = gr.laatst = k.id; gr.berichten = gr.bewaard?.[k.id] || []; bstUit(k.id); gr.vanaf = nieuwIn(k) ? gelezenTot(k.id) : 0; return { g: k }; }
  }
  const b = !smal() && !(metGroepen() && !gr.geladen && !gr.fout) && schoolLijst()[0]; if (b) { gekozenBericht = b.id; return { b }; }
  return null;
}
function openGroep(id) {
  if (smal() && !gr.open) lijstStand = schuiver().scrollTop;
  const g = gr.lijst.find(x => x.id === id); if (!g) return; samenBinnen = true;
  const zelfde = gr.open === id && scherm === 'groepen' && !gr.wacht; gr.wacht = false; scherm = 'groepen'; detail = false; gr.tab = 'chat';
  if (!zelfde) { gr.open = gr.laatst = id; gr.berichten = gr.bewaard?.[id] || []; bstUit(id); gr.vak = null; gr.vanaf = nieuwIn(g) ? gelezenTot(id) : 0; grPlan.klaar = false; }
  teken(); if (smal()) naarHoogte(0); else gr.vak?.tekst.focus({ preventScroll: true });
}
function openBericht(id) { samenBinnen = true; if (smal()) lijstStand = schuiver().scrollTop; gr.open = null; gr.wacht = false; gekozenBericht = id; scherm = 'berichten'; detail = true; teken(); if (smal()) naarHoogte(0); }
function samenTerug() { gr.open = null; gr.wacht = false; gr.tab = 'chat'; detail = false; if (metGroepen()) scherm = 'groepen'; teken(); naarHoogte(lijstStand); }

// ---------- kop en zijbalk ----------
const GTABS = [['chat', 'Chat'], ['plan', 'Organiseren'], ['bestanden', 'Bestanden']];
const samenSeg = (l, nu, zet) => el('div', 'seg', ...l.map(([k, t]) => { const b = knop('', () => { if (nu !== k) zet(k); }, t); b.setAttribute('aria-pressed', nu === k); return b; }));
function samenKop() {
  const o = samenOpen(), n = nieuwSamen(); document.documentElement.classList.toggle('ingesprek', smal() && !!(o?.g || o?.w)); if (!(smal() && o?.g) && document.documentElement.classList.contains('chattypt')) zetKb(0);
  if (smal() && o?.g) {
    const g = o.g, leden = gr.tab === 'leden', meer = knop('rondknop kopmeer', () => { gr.tab = 'leden'; teken(); }, ikoon('M5.500 12h.1M12 12h.1M18.500 12h.1')); meer.setAttribute('aria-label', 'Leden en opties');
    return { titel: grNaam(g), eenregel: true, sub: leden ? 'Leden en opties' : ledenTekst(g), terug: leden ? () => { gr.tab = 'chat'; teken(); } : samenTerug, rechts: leden ? null : meer, onder: leden ? null : samenSeg(GTABS, gr.tab || 'chat', k => { gr.tab = k; teken(); }) };
  }
  if (smal() && o?.w) return { titel: o.w.v.klas, eenregel: true, sub: o.w.s === 'nee' ? 'Niet toegelaten' : 'Wacht op een klasgenoot', terug: samenTerug };
  if (smal() && o?.b) return { titel: o.b.onderwerp || '(geen onderwerp)', leeskop: true, terug: samenTerug };
  const beide = metGroepen() && metSchool(), vr = nieuweVragen();
  return { titel: 'Samen', knoppen: [samenNieuw()], sub: n ? [n - vr && `${n - vr} ongelezen`, vr && (smal() ? telTekst(vr, 'vraag', 'vragen') : telTekst(vr, 'klasgenoot wil erbij', 'klasgenoten willen erbij'))].filter(Boolean).join(', ') : 'Alles gelezen', onder: smal() && beide ? samenSeg([['alles', 'Alles'], ['nieuw', 'Ongelezen'], ['groepen', 'Groepen'], ['school', 'Smartschool']], samenToon, k => { samenToon = k; teken(); }) : null };
}
function samenZij() {
  const uit = [], kies = (k, t, d) => { const b = knop('zijkeus', () => { samenToon = k; teken(); }, ikoon(d), t); if (samenToon === k) b.setAttribute('aria-current', 'true'); return b; };
  const G = metGroepen(), S = metSchool();
  if (G || S) uit.push(['Bekijken', kies('alles', 'Alles', 'M4 5h16v11H11l-4 4v-4H4z'), kies('nieuw', 'Ongelezen', 'M12 8a4 4 0 100 8 4 4 0 000-8'), ...(G && S ? [kies('groepen', 'Groepen', 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7M3 20a6 6 0 0112 0M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500A6 6 0 0121 20'), kies('school', 'Smartschool', 'M3 6h18v13H3zM3.500 7l8.500 6 8.500-6')] : [])]);
  return uit;
}
// Nieuwe groep, een code of een eigen bericht: alles achter één plus in de kop.
function samenNieuw() {
  if (BEKIJK) return null; const l = [metGroepen() && ['Nieuwe groep', () => nieuweGroep(), 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7M3 20a6 6 0 0112 0M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500A6 6 0 0121 20', '#FF9E8A'], metGroepen() && ['Deelnemen met code', () => toetreden(), 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', '#FF9E8A'], metSchool() && ['Eigen bericht', eigenBericht, 'M4 20l1-4L16.500 4.500l3 3L8 19z', '#FF9E8A']].filter(Boolean); if (!l.length) return null;
  const k = knop('rondknop samenplus', () => {
    if (!smal()) { if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), l.map(([t, f]) => [t, f]), k); pop.n.classList.add('plusmenu'); [...pop.n.querySelectorAll('[role=menuitem]')].forEach((b, i) => { const x = el('span', 'plusicoon', ikoon(l[i][2])); x.style.setProperty('--pk', l[i][3]); x.style.setProperty('--pt', '#16181D'); b.prepend(x); }); return plaatsBij(pop.n, k.getBoundingClientRect(), true); }
    vormVenster({ klein: true, kleur: '#FF9E8A', titel: 'Nieuw', sub: 'Bij Samen', inhoud: [el('div', 'snkeuzes', ...l.map(([t, f, d, kl]) => { const x = icoonTegel(d); x.style.background = kl; x.style.color = '#16181D'; return knop('snkeus', () => { nfDicht(); f(); }, x, el('b', '', t)); }))], sluitTekst: 'Sluiten' });
  }, ikoon('M12 5v14M5 12h14')); k.setAttribute('aria-label', 'Nieuw'); k.dataset.tip = 'Nieuw'; k.setAttribute('aria-haspopup', smal() ? 'dialog' : 'menu'); return k;
}
const eigenBericht = () => bewerk('bericht', null, { van: 'Ik', datum: new Date().toISOString() });

// ---------- de lijst links ----------
const telBol = (n, stil) => n ? el('i', 'telbol' + (stil ? ' stil_' : ''), n > 99 ? '99+' : String(n)) : null;
// Eén rij, overal dezelfde: naam en uur boven, bericht en teller onder. Het icoontje op de foto zegt wat het is: een groep, een chat of Smartschool.
const GSOORT = { groep: ['groep', 'groep', 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7M3 20a6 6 0 0112 0M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500A6 6 0 0121 20'], chat: ['chat', 'chat', 'M4 5h16v11H11l-4 4v-4H4z'], school: ['school', 'Smartschool', 'M3 6h18v13H3zM3.500 7l8.500 6 8.500-6'] };
function gesprekRij(rond, naam, sub, tijd, n, open, gekozen, stil, klip, merk) {
  const k = knop('gesprek' + (n && !stil ? ' nieuw_' : '') + (n || stil ? ' teken_' : ''), open, merk ? el('span', 'gvak', rond, el('i', 'gsoort ' + merk[0], ikoon(merk[2]))) : rond, el('span', 'groei', el('b', 'knip', naam), klip ? el('span', 'knip metklip', ikoon(KLIP), sub) : el('span', 'knip', sub)), el('span', 'gesprekrechts', el('small', '', tijd), n ? telBol(n, stil) : stil ? ikoon('M6 16V11a6 6 0 019-5.200M18 11v5l1.500 2h-13M10 20a2 2 0 004 0M4 4l16 16') : null));
  zegNaam(k, merk && merk[1], n && (n === 1 ? 'nieuw bericht' : 'nieuwe berichten'), stil && 'meldingen uit', klip && 'met bijlage'); if (gekozen) k.setAttribute('aria-current', 'true'); return k;
}
const voorproef = (b, prive) => {
  if (!b) return 'Nog geen berichten'; const ik = b.user_id === gr.ik, wie = ik ? 'Jij' : gr.namen[b.user_id] || 'Iemand';
  return b.tekst === '📎' ? `${wie} stuurde een bestand` : (ik || !prive ? wie + ': ' : '') + b.tekst.replace(/\s+/g, ' ');
};
// Wat ongelezen was toen je Samen opende, blijft bovenaan tot je weggaat. Zo verspringt de lijst niet terwijl je leest.
let samenVers = new Set(), samenBinnen = false;
const versGroep = g => !grMij(g)?.stil && nieuwIn(g) + vragenVan(g).length > 0;
function samenOrde(gl, sl) {
  const l = [...gl.map(g => ({ g, id: 'g' + g.id, vers: versGroep(g), t: Date.parse(laatsteVan(g)?.aangemaakt) || 0 })), ...sl.map(b => ({ b, id: 'b' + b.id, vers: !!b.ongelezen, t: Date.parse(b.datum) || 0 }))];
  for (const x of l) if (x.vers) samenVers.add(x.id); return l.sort((x, y) => samenVers.has(y.id) - samenVers.has(x.id) || y.t - x.t);
}
const samenWeg = () => { samenVers.clear(); samenBinnen = false; };
const groepRij_ = (g, o, merk) => metMenu(gesprekRij(groepRond(g, g.soort === 'prive' ? '' : 'gvier'), grNaam(g), vragenVan(g).length ? `${vragenVan(g)[0].naam} vraagt toegang tot de klasgroep` : voorproef(laatsteVan(g), g.soort === 'prive'), wanneerKort(laatsteVan(g)?.aangemaakt), nieuwIn(g) + vragenVan(g).length, () => openGroep(g.id), o?.g === g, grMij(g)?.stil, false, merk && (g.soort === 'prive' ? GSOORT.chat : GSOORT.groep)), () => groepActies(g));
const schoolRij_ = (b, o, merk) => metMenu(gesprekRij(rondje(b.van), b.van || 'Smartschool', b.onderwerp || '(geen onderwerp)', wanneerKort(b.datum), b.ongelezen ? 1 : 0, () => openBericht(b.id), o?.b?.id === b.id, false, !!(bijlagenVan(b).length || b.bijlageAantal), merk && GSOORT.school), () => berichtActies_(b));
function gesprekken() {
  const o = samenOpen(), q = zoek.trim().toLowerCase(), uit = [], G = metGroepen() && samenToon !== 'school', S = metSchool() && samenToon !== 'groepen', nieuw = samenToon === 'nieuw';
  const gl = G && gr.geladen ? groepenOpTijd().filter(g => (!nieuw || nieuwIn(g) || vragenVan(g).length || o?.g === g) && (!q || `${grNaam(g)} ${(gr.leden[g.id] || []).map(x => gr.namen[x.user_id]).join(' ')}`.toLowerCase().includes(q))) : [];
  const sl = S ? schoolLijst().filter(b => (!nieuw || b.ongelezen || o?.b?.id === b.id) && (!q || `${b.van} ${b.onderwerp} ${b.tekst}`.toLowerCase().includes(q))) : [];
  if ((G ? gr.lijst.length : 0) + (S ? schoolLijst().length : 0) > 7 || q) { const z = zoekveld('Zoek een gesprek'); z.classList.add('samenzoek'); uit.push(z); }
  if (G && !gr.geladen) { if (!gr.fout) laadSamen(); uit.push(gr.fout ? leeg('Je groepen laden niet. ' + gr.fout, knop('knop stil', () => { gr.fout = ''; laadSamen(true); teken(); }, 'Opnieuw proberen')) : el('div', 'gskel', el('i'), el('i'), el('i'))); }
  // Eén lijst: groepen en berichten uit Smartschool door elkaar, ongelezen eerst, dan het nieuwste.
  const merk = G && S, l = samenOrde(gl, sl), rijen_ = l.slice(0, samenMeer).map(x => x.g ? groepRij_(x.g, o, merk) : schoolRij_(x.b, o, merk));
  const wacht = G && !q && !nieuw && gr.geladen && klasRij(o), klas = G && !q && !nieuw && klasKaart(); if (wacht) rijen_.unshift(wacht); if (klas) rijen_.splice(6, 0, klas);
  if (rijen_.length) uit.push(el('section', 'deel gdeel', ...rijen_));
  if (l.length > samenMeer) uit.push(knop('deelknop', () => { samenMeer += 60; teken(); }, `Nog ${l.length - samenMeer} oudere`));
  const kaal = smal() && !nieuw && !q && !rijen_.length && (gr.geladen || !G); if (kaal) uit.push(leegTekening('samen'), el('h3', 'leegkop', 'Nog geen gesprekken'));
  if (!nieuw && !q) { if (G && gr.geladen && !gl.length && !wacht) uit.push(el('p', 'glegetekst', 'Chat, verdeel taken en deel bestanden met je klas of een groep. Deelnemen kan met een code.')); if (S && !sl.length) uit.push(el('p', 'glegetekst', 'Berichten van je school via Smartschool verschijnen hier automatisch.')); }
  if (kaal && G) uit.push(el('div', 'knoppen', knop('knop', nieuweGroep, '+ Nieuwe groep'), knop('knop stil', toetreden, 'Deelnemen met code')));
  if (nieuw && !uit.some(x => x.matches('.gdeel'))) uit.push(leeg('Je hebt alles gelezen.'));
  else if (q && !gl.length && !sl.length) uit.push(leeg(`Niets gevonden voor “${zoek.trim()}”.`));
  if (BEKIJK) uit.push(el('p', 'glegetekst', 'Groepen zijn privé en worden hier niet getoond.'));
  if (!uit.length) uit.push(leeg('Samen staat uit. Je beheerder kan het aanzetten.'));
  return uit;
}
const lijstVak = () => el('div', 'gesprekken blijfstaan', ...gesprekken());

// ---------- organiseren, op laptop ----------
// De kolom staat er vanzelf zodra er iets in zit. Anders open je ze met de knop in de kop van de groep. Je keuze blijft tot je Gradus sluit.
let orgKeuze = {};
const orgVol = () => grPlan.taken.length + grPlan.voorstellen.length + grPlan.links.length + (grPlan.notities || []).length > 0;
function orgIsOpen(g) { planLaadt(g); if (orgKeuze[g.id] === undefined && grPlan.g === g.id && orgVol()) orgKeuze[g.id] = true; return !!orgKeuze[g.id]; }
function orgKnop(g) {
  const open = orgIsOpen(g), k = knop('orgknop' + (open ? ' aan' : ''), () => orgWissel(g), ikoon('M4 5h16v14H4zM14.500 5v14'), el('span', '', 'Organiseren')); k.setAttribute('aria-label', 'Organiseren');
  k.setAttribute('aria-expanded', open); if (document.activeElement?.matches('.orgknop')) queueMicrotask(() => k.focus({ preventScroll: true })); return k;
}
function orgWissel(g) {
  const k = document.querySelector('.samenkolommen'), van = getComputedStyle(k).gridTemplateColumns, v = gr.vak, onder = v.onder; orgKeuze[g.id] = !orgKeuze[g.id]; teken(); document.querySelector('.orgknop')?.focus({ preventScroll: true });
  if (rustig()) return;
  const naar = getComputedStyle(k).gridTemplateColumns.split(' '), p = k.querySelector('.gpaneel'), begin = van.split(' '), opt = { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' };
  // Openen: de chat maakt plaats terwijl de kolom van rechts komt. Staan ze onder elkaar, dan verschijnt ze gewoon.
  if (p && getComputedStyle(p).gridRowStart === 'auto') begin.push(naar[2]);
  if (begin.length === naar.length) { const a = k.animate([{ gridTemplateColumns: begin.join(' ') }, { gridTemplateColumns: naar.join(' ') }], opt); k.classList.add('schuift_'); const mee = () => { if (onder) v.lijst.scrollTop = v.lijst.scrollHeight; if (a.playState === 'running') requestAnimationFrame(mee); }; mee(); a.onfinish = a.oncancel = () => { k.classList.remove('schuift_'); if (onder) v.lijst.scrollTop = v.lijst.scrollHeight; }; }
  p?.animate([{ opacity: 0 }, { opacity: 1 }], opt);
}

// ---------- het scherm ----------
let samenWas = '';
function samenScherm() {
  const o = samenOpen(), tab = gr.tab || 'chat';
  if (smal()) {
    if (o?.g) return tab === 'chat' ? chatVak(o.g) : [el('div', 'gscrol blijfstaan', ...({ plan: planDelen, bestanden: bestandDelen, leden: ledenDelen }[tab](o.g)))];
    if (o?.w) return [klasWacht(o.w)];
    if (o?.b) return berichtDelen(o.b);
    return gesprekken();
  }
  const sleutel = o?.g?.id || (o?.w ? 'klaswacht' : o?.b?.id) || '', delen = [lijstVak()];
  if (o?.g) {
    const g = o.g, meer = meerKnop(() => groepActies(g), grNaam(g)), org = orgKnop(g);
    const hoofd = el('header', 'chathoofd', groepRond(g, g.soort === 'prive' ? '' : 'gvier'), el('div', 'groei', el('h3', '', grNaam(g)), el('span', 'knip', ledenTekst(g, 6))), org, meer), vak = chatVak(g), midden = gr.vak.midden ||= el('section', 'chatkader'); zetKinderen(midden, [hoofd, ...vak]);
    delen.push(midden);
    if (orgIsOpen(g)) delen.push(el('div', 'gpaneel blijfstaan', samenSeg([['plan', 'Organiseren'], ['bestanden', 'Bestanden'], ['leden', 'Leden']], samenPaneel, k => { samenPaneel = k; teken(); }), ...({ plan: planDelen, bestanden: bestandDelen, leden: ledenDelen }[samenPaneel](g))));
  } else if (o?.w) delen.push(el('section', 'chatkader leegkader', klasWacht(o.w)));
  else if (o?.b) delen.push(el('section', 'chatkader leesvak blijfstaan', ...berichtDelen(o.b)));
  else delen.push(el('section', 'chatkader leegkader', metGroepen() && gr.geladen && !gr.lijst.length ? leegTekening('samen') : null, leeg(metGroepen() && !gr.geladen && !gr.fout ? 'Even geduld.' : metGroepen() && !gr.lijst.length && gr.geladen ? 'Nog geen gesprekken. Maak een groep of vul een code in.' : 'Kies een gesprek.', ...(metGroepen() && gr.geladen ? [knop('knop', nieuweGroep, '+ Nieuwe groep'), knop('knop stil', toetreden, 'Deelnemen met code')] : []))));
  if (samenWas && samenWas !== sleutel && !rustig()) delen.slice(1).forEach(n => queueMicrotask(() => n.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' })));
  samenWas = sleutel;
  if (o?.g) { const k = gr.vak.kolommen ||= el('div', 'samenkolommen'); zetKinderen(k, delen); k.classList.toggle('zonder_', delen.length < 3); return [k]; }
  return [el('div', 'samenkolommen twee_', ...delen)];
}
// Ververst zonder je tekst of je plaats te storen: enkel de lijst en de berichten worden vervangen.
let verversStraks;
function verversSamen() {
  if (pop) { clearTimeout(verversStraks); verversStraks = setTimeout(() => isSamen() && verversSamen(), 300); return; } // wacht tot je menu dicht is
  vergeet(); menu();
  const typt = gr.vak?.tekst.isConnected && document.activeElement === gr.vak.tekst;
  if (!typt) return teken();
  const l = document.querySelector('.gesprekken'); if (l) { const y = l.scrollTop, n = lijstVak(); l.replaceWith(n); n.scrollTop = y; }
  gr.vak.vul(); if (!smal()) $('kopsub').textContent = samenKop().sub;
}

// ---------- chat ----------
function metLinks(t) {
  const n = el('span', 'tekst'); let i = 0;
  for (const m of t.matchAll(/https:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g)) { n.append(t.slice(i, m.index)); const a = el('a', '', m[0].replace(/^https:\/\/(www\.)?/, '')); a.href = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer'; n.append(a); i = m.index + m[0].length; }
  n.append(t.slice(i)); return n;
}
const chatDag = d => { const n = -inDagen(d); return n <= 0 ? 'Vandaag' : n === 1 ? 'Gisteren' : new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()); };
function chatVak(g) {
  if (gr.vak?.g !== g.id) gr.vak = maakChat(g);
  const v = gr.vak; queueMicrotask(() => { v.vul(); v.lijst.scrollTop = v.onder ? v.lijst.scrollHeight : v.top; v.maat(); });
  return v.delen;
}
function maakChat(g) {
  const lijst = el('div', 'chatlijst'), v = { g: g.id, lijst, onder: true, top: 0, bekend: null }; gr.klad ||= {}; gr.bewaard ||= {};
  lijst.setAttribute('role', 'log'); lijst.setAttribute('aria-live', 'polite'); lijst.setAttribute('aria-label', 'Berichten'); lijst.tabIndex = 0;
  lijst.addEventListener('scroll', () => { if (!lijst.isConnected || v.volgt) return; v.top = lijst.scrollTop; v.onder = lijst.scrollHeight - lijst.scrollTop - lijst.clientHeight < 60; naarOnder.hidden = v.onder; if (v.onder) gelezen(); }, { passive: true });
  lijst.addEventListener('touchstart', () => { clearTimeout(v.volgt); v.volgt = 0; v.kijk?.disconnect(); }, { passive: true }); // zelf scrollen gaat voor
  const naarOnder = knop('naaronder', () => lijst.scrollTo({ top: lijst.scrollHeight, behavior: rustig() ? 'auto' : 'smooth' }), ikoon('M6 9l6 6 6-6')); naarOnder.hidden = true; naarOnder.setAttribute('aria-label', 'Naar het nieuwste bericht');
  const gelezen = () => { if (document.hidden || !lijst.isConnected) return; const l = gr.berichten.filter(b => typeof b.id === 'number').at(-1); if (l) meldStand(g.id, 'l', l.id); if (l && nieuwIn(g)) { zetGelezen(g.id, l.id); menu(); if (!smal()) $('kopsub').textContent = samenKop().sub; document.querySelector('.gesprek[aria-current] .telbol')?.remove(); } else if (l) zetGelezen(g.id, l.id); };
  const bijlagenVan = b => (gr.bst || []).filter(x => x.bericht_id === b.id);
  const bubbel = b => {
    const eigen = b.user_id === gr.ik, bij = bijlagenVan(b), uit = [];
    if (b.tekst !== '📎') uit.push(el('div', 'bubbel', metLinks(b.tekst)));
    for (const x of bij) uit.push(grIsBeeld(x) ? grFoto(x) : grChip(x));
    if (b.tekst === '📎' && !bij.length) uit.push(el('div', 'bubbel zacht_', gr.bstG === g.id ? 'Bestand verwijderd' : 'Bestand laden...'));
    for (const n of uit) {
      n.classList.add('bstuk'); if (b.wacht) n.classList.add('wacht_'); if (v.bekend && !v.bekend.has(b.id) && !b.stil_) { n.classList.add('vers_'); n.addEventListener('animationend', e => { if (e.animationName === 'bvers') n.classList.remove('vers_'); }); }
      if (b.wacht) continue;
      metMenu(n, () => chatActies(b, g));
      if (n.matches('.bubbel')) { n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-label', `${b.tekst}, ${eigen ? 'jij' : gr.namen[b.user_id] || 'iemand'} om ${uurVan(b.aangemaakt)}`); const menu_ = () => n.isConnected && openMenu(n.getBoundingClientRect(), chatActies(b, g), n), open = () => { if (!document.documentElement.classList.contains('chattypt')) return menu_(); v.tekst.blur(); setTimeout(menu_, 620); }; n.onclick = e => { if (!e.target.closest('a') && !String(getSelection())) open(); }; n.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === n) { e.preventDefault(); open(); } }; }
    }
    return uit;
  };
  // Onder je laatste bericht: verstuurd, afgeleverd of gezien. Is een ouder bericht wel al gezien, dan staat dat daar.
  v.stand = () => {
    const mijn = gr.berichten.filter(b => !b.verwijderd && b.user_id === gr.ik), l = mijn.at(-1), zicht = gr.berichten.filter(b => !b.verwijderd);
    const gz = l && !l.wacht && berichtStand(g, l.id).gezien.length ? null : mijn.filter(b => b !== l && !b.wacht && berichtStand(g, b.id).gezien.length).at(-1), nodig = [gz, l].filter(Boolean), oud = new Map([...lijst.querySelectorAll('.bstand')].map(n => [n.dataset.b, n]));
    for (const b of nodig) {
      const t = standTekst(g, b, b === zicht.at(-1)), id = String(b.id), na = lijst.querySelector(`[data-laatste="${id}"]`); if (!t || !na) continue;
      let n = oud.get(id); oud.delete(id);
      if (!n) { const veel = g.soort !== 'prive' && !b.wacht && (gr.leden[g.id] || []).length > 2; n = veel ? knop('bstand', () => standVenster(g, b)) : el('small', 'bstand'); n.dataset.b = id; na.after(n); }
      if (n.textContent !== t) { const eerst = !n.textContent; n.textContent = t; n.setAttribute('aria-label', 'Status: ' + t); if (!eerst && !rustig()) n.animate([{ opacity: 0, transform: 'translateY(-3px)' }, { opacity: 1, transform: 'none' }], { duration: SNEL, easing: 'cubic-bezier(.22,1,.36,1)' }); }
    }
    for (const n of oud.values()) n.remove(); if (v.onder) lijst.scrollTop = lijst.scrollHeight;
  };
  // Wil er iemand bij de klas, dan staat dat boven het gesprek.
  const vraag = el('div', 'chatvraag'); let vraagWas = null;
  v.vraagt = () => { const l = vragenVan(g).map(x => x.user_id).join(); if (l === vraagWas) return; const eerst = vraagWas === null; vraagWas = l; const k = klasVragen(g); vraag.replaceChildren(...(k ? [k] : [])); vraag.hidden = !k; if (k && !eerst && !rustig()) k.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' }); if (v.onder) lijst.scrollTop = lijst.scrollHeight; };
  v.vul = () => {
    v.vraagt();
    if (pop?.van && lijst.contains(pop.van)) { clearTimeout(v.straks); v.straks = setTimeout(v.vul, 300); return; } // niet verversen onder een open menu
    // Eerst de blokken bepalen, dan enkel maken wat nieuw is of veranderde. De rest van het gesprek blijft gewoon staan.
    const zicht = gr.berichten.filter(b => !b.verwijderd), blokken = []; let vorige = null, blok = null, dag = '', streep = false;
    const los = (sl, maak) => { blokken.push({ sl, maak }); vorige = null; };
    for (const b of zicht) {
      const d = new Date(b.aangemaakt), dg = d.toDateString(), eigen = b.user_id === gr.ik;
      if (dg !== dag) { dag = dg; const t = chatDag(d); los('dag' + t, () => el('div', 'chatdag', t)); }
      if (gr.vanaf && !streep && typeof b.id === 'number' && b.id > gr.vanaf && !eigen) { streep = true; los('nieuw', () => el('div', 'chatnieuw', el('span', '', 'Nieuw'))); }
      if (!vorige || vorige.user_id !== b.user_id || d - new Date(vorige.aangemaakt) > 6e5) {
        const l = [], kop = eigen ? uurVan(d) : `${gr.namen[b.user_id] || 'Iemand'} ${uurVan(d)}`; blok = { sl: kop, l };
        blok.maak = () => { const stapel = el('div', 'bstapel', el('small', '', kop)); for (const x of l) { const st = bubbel(x); st.at(-1).dataset.laatste = x.id; stapel.append(...st); } return el('div', 'bgroep' + (eigen ? ' eigen' : ''), eigen ? null : persoon(b.user_id), stapel); };
        blokken.push(blok);
      }
      blok.l.push(b); blok.sl += '|' + JSON.stringify([b.id, b.tekst, !!b.wacht, bijlagenVan(b).map(x => x.id), gr.bstG === g.id]); vorige = b;
    }
    const alleen = (gr.leden[g.id] || []).length < 2;
    if (!blokken.length) los('leeg' + !!gr.bewaard[g.id] + alleen, () => gr.bewaard[g.id] ? el('div', 'chatleeg', groepRond(g, 'groot'), el('b', '', 'Nog geen berichten'), alleen ? el('p', '', 'Je bent het enige lid. Deel de code om anderen uit te nodigen.') : el('p', '', 'Stuur het eerste bericht.'), alleen ? knop('knop', () => codeVenster(g), 'Code delen') : null) : el('div', 'gskel chatskel', el('i'), el('i'), el('i')));
    const er = new Map([...lijst.children].map(n => [n._sl, n])), uit = blokken.map(({ sl, maak }) => { const n = er.get(sl) || maak(); er.delete(sl); n._sl = sl; return n; });
    const was = lijst.scrollTop; zetKinderen(lijst, uit); v.stand(); v.bekend = gr.bewaard[g.id] ? new Set(zicht.map(b => b.id)) : null;
    lijst.scrollTop = v.onder ? lijst.scrollHeight : was; if (v.onder) gelezen();
  };
  laadBerichten(g.id).then(() => { gr.bstG = g.id; v.bekend = null; gr.bewaard[g.id] = gr.berichten; v.vul(); }, e => { gr.bewaard[g.id] ||= []; meldFout('Berichten laden mislukt: ' + e.message); });

  const tekst = el('textarea'); Object.assign(tekst, { rows: 1, maxLength: 2000, placeholder: 'Schrijf een bericht', value: gr.klad[g.id] || '' }); tekst.setAttribute('aria-label', 'Bericht');
  const stuur = el('button', 'stuurknop', ikoon('M5 12h13M12.500 6l6 6-6 6')); stuur.type = 'submit'; stuur.setAttribute('aria-label', 'Versturen');
  const wacht = [], wachtLijst = el('div', 'wachtlijst'); wachtLijst.hidden = true;
  const staat = () => { stuur.classList.toggle('klaar_', !!tekst.value.trim() || wacht.length > 0); };
  const tekenWacht = () => { wachtLijst.replaceChildren(...wacht.map((f, i) => { const x = knop('wachtweg', () => { wacht.splice(i, 1); tekenWacht(); }, ikoon('M6 6l12 12M18 6L6 18')); x.setAttribute('aria-label', f.name + ' weglaten'); return el('span', 'wachtstuk', el('span', 'knip', f.name), el('small', '', grGrootte(f.size)), x); })); wachtLijst.hidden = !wacht.length; staat(); };
  const voegWacht = l => { for (const f of l) { const e = grControle(f); if (e) meldFout(e); else if (wacht.length >= 10) meldFout('Maximaal 10 bestanden per bericht.'); else wacht.push(f); } tekenWacht(); tekst.focus(); };
  const klem = knop('klemknop', () => kiesBestanden(voegWacht), ikoon(PAPERCLIP)); klem.setAttribute('aria-label', 'Bestand of foto toevoegen'); klem.dataset.tip = 'Bestand of foto';
  const form = el('form', 'chatvorm_', klem, tekst, stuur);
  v.maat = () => { if (CSS.supports('field-sizing', 'content')) return; tekst.style.height = 'auto'; tekst.style.height = Math.min(tekst.scrollHeight, 132) + 'px'; };
  tekst.oninput = () => { gr.klad[g.id] = tekst.value; v.maat(); staat(); };
  tekst.onpaste = e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); voegWacht(f); } };
  tekst.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); form.requestSubmit(); } };
  opentKlavier(tekst);
  tekst.onfocus = () => setTimeout(() => { if (v.onder) lijst.scrollTop = lijst.scrollHeight; }, 320);
  const vak = el('div', 'chatlijf', lijst, naarOnder);
  vak.ondragover = e => { e.preventDefault(); vak.classList.add('sleept'); }; vak.ondragleave = e => { if (!vak.contains(e.relatedTarget)) vak.classList.remove('sleept'); }; vak.ondrop = e => { e.preventDefault(); vak.classList.remove('sleept'); voegWacht([...e.dataTransfer.files]); };
  stuur.onmousedown = e => e.preventDefault(); houdKlavier(stuur, () => form.requestSubmit()); houdKlavier(klem, () => klem.click()); // het toetsenbord blijft open
  form.onsubmit = async e => {
    e.preventDefault(); const t = tekst.value.trim(), mee = wacht.splice(0); if (!t && !mee.length) return;
    const nep = { id: 'w' + Date.now(), user_id: gr.ik, tekst: t || `${mee.length === 1 ? mee[0].name : telTekst(mee.length, 'bestand', 'bestanden')} versturen...`, aangemaakt: new Date().toISOString(), wacht: true };
    gr.berichten = [...gr.berichten, nep]; tekst.value = ''; gr.klad[g.id] = ''; v.maat(); tekenWacht(); v.onder = true; gr.vanaf = 0; v.vul();
    const weg = m => { gr.berichten = gr.berichten.filter(b => b !== nep); if (!tekst.value) tekst.value = gr.klad[g.id] = t; wacht.push(...mee); tekenWacht(); v.maat(); if (gr.open === g.id) v.vul(); meldFout(m); };
    try {
      const rijen = mee.length ? await grUpload(g, mee) : [];
      const { data: nieuw, error } = await db.from('berichten').insert({ groep_id: g.id, user_id: gr.ik, tekst: t || '📎' }).select('id').single();
      if (error) return weg(/row-level|policy/i.test(error.message) ? 'Dit bericht kan niet verstuurd worden. Je bent geblokkeerd of zit niet meer in de groep.' : 'Niet verstuurd: ' + error.message);
      if (rijen.length) await grBewaar(rijen, { bericht_id: nieuw.id }).catch(x => meldFout('Bestand toevoegen mislukt: ' + x.message));
    } catch (x) { return weg('Niet verstuurd: ' + (x.message || 'geen verbinding')); }
    await Promise.all([laadBerichten(g.id), laadRecent()]).catch(() => {});
    if (gr.open !== g.id) return; gr.bewaard[g.id] = gr.berichten; v.bekend?.add(gr.berichten.at(-1)?.id); v.vul();
    const l = document.querySelector('.gesprekken'); if (l) { const y = l.scrollTop, n = lijstVak(); l.replaceWith(n); n.scrollTop = y; }
  };
  staat(); return Object.assign(v, { tekst, form, delen: [vraag, vak, wachtLijst, form] });
}
function chatActies(b, g) {
  const eigen = b.user_id === gr.ik;
  return [eigen && (gr.leden[g.id] || []).length > 2 && ['Gelezen door', () => standVenster(g, b)], b.tekst !== '📎' && ['Tekst kopiëren', () => kopieer(b.tekst, 'Gekopieerd.')], aan('agenda') && b.tekst !== '📎' && ['Taak maken', () => bewerk('agenda', null, { soort: 'taak', naam: b.tekst.slice(0, 120) })],
    eigen ? ['Verwijderen', async () => { if (await bevestig('Dit bericht voor iedereen verwijderen?')) doe(async () => { const { error } = await db.from('berichten').update({ verwijderd: true }).eq('id', b.id); if (error) throw error; await db.from('groep_bestanden').delete().eq('bericht_id', b.id); await Promise.all([laadBerichten(g.id), laadRecent()]); }); }, true] : ['Melden', () => melden('bericht', String(b.id))],
    !eigen && ['Blokkeren ' + (gr.namen[b.user_id] || 'deze persoon'), () => blokkeer(b.user_id), true]];
}

// ---------- organiseren ----------
const planLaadt = g => {
  if (grPlan.g === g.id && grPlan.klaar) return null;
  if (grPlan.bezig !== g.id) { const eerste = grPlan.g !== g.id; if (eerste) grPlan = grPlannen[g.id] ? { ...grPlannen[g.id], klaar: false } : { g: g.id, taken: [], voorstellen: [], links: [], notities: [], klaar: false, leeg: true }; grPlan.bezig = g.id; const foto = () => JSON.stringify([grPlan.leeg, grPlan.taken, grPlan.voorstellen, grPlan.links, grPlan.notities, gr.bst]), was = foto(); laadPlan(g.id).then(() => isSamen() && foto() !== was && verversPaneel(), e => { grPlan.klaar = true; grPlan.bezig = null; meldFout('Laden mislukt: ' + e.message); }); }
  return grPlan.leeg ? [el('div', 'gskel', el('i'), el('i'), el('i'))] : null;
};
// Enkel het paneel vervangen, zodat de chat en je tekst blijven staan.
function verversPaneel() { const p = document.querySelector('.gpaneel'); if (p) { vergeet(); const g = gr.lijst.find(x => x.id === gr.open); if (g) p.replaceChildren(p.firstChild, ...({ plan: planDelen, bestanden: bestandDelen, leden: ledenDelen }[samenPaneel](g))); balken(); } else { const g = gr.lijst.find(x => x.id === gr.open); if (smal() || !g || orgIsOpen(g)) teken(); } }
const hoofdMoment = o => grMoment(o).replace(/^./, c => c.toUpperCase()).replace(/\./g, '');
const plusKnop = (t, f) => knop('deelknop', f, '+ ' + t);
function planDelen(g) {
  const l = planLaadt(g); if (l) return l;
  const taken = grPlan.taken.slice().sort((a, b) => a.klaar - b.klaar || (a.deadline || '9').localeCompare(b.deadline || '9'));
  const taakRij_ = t => {
    const mag = !t.wie || t.wie === gr.ik, v = knop('vinkje' + (t.klaar ? ' aan' : ''), () => {
      if (!mag) return toast(`Enkel ${grWie(t.wie)} kan deze taak afvinken.`);
      t.klaar = !t.klaar; v.classList.toggle('aan', t.klaar); v.setAttribute('aria-checked', t.klaar); rij.classList.toggle('af_', t.klaar);
      doe(async () => { const { error } = await db.from('groep_taken').update({ klaar: t.klaar }).eq('id', t.id); if (error) { t.klaar = !t.klaar; throw error; } await laadGroepAgenda(); });
    }, teken_('vink')); v.setAttribute('role', 'checkbox'); v.setAttribute('aria-checked', !!t.klaar); v.setAttribute('aria-label', t.titel); v.style.setProperty('--vk', 'var(--nadruk)'); v.style.setProperty('--op', 'var(--opnadruk)'); if (!mag) v.classList.add('nietmijn');
    const n = (gr.bst || []).filter(b => b.taak_id === t.id).length, laat = !t.klaar && t.deadline && t.deadline < lokaalDag(new Date());
    const wie = t.wie ? persoon(t.wie, 'klein_') : null, actie = () => [[n ? `Bestanden (${n})` : 'Bestand toevoegen', () => taakBestanden(g, t)], kanWeg(g, t) && ['Verwijderen', () => grWeg('groep_taken', t.id), true]];
    const rij = el('div', 'gtaak' + (t.klaar ? ' af_' : ''), v, el('div', 'groei', el('b', '', t.titel), el('span', laat ? 'laat_' : '', [t.wie ? '' : 'Iedereen', t.deadline ? `tegen ${grDatum(t.deadline)}${t.uur ? ', ' + t.uur.slice(0, 5) : ''}` : 'geen datum', n && telTekst(n, 'bestand', 'bestanden')].filter(Boolean).join(', '))), wie, meerKnop(actie, t.titel));
    return metMenu(rij, actie);
  };
  const voorstel = v => {
    const st = v.stemmen || {}, mijn = Array.isArray(st[gr.ik]) ? st[gr.ik] : [], voor = o => Object.entries(st).filter(([, a]) => Array.isArray(a) && a.includes(o)).map(([u]) => u), meest = Math.max(1, ...v.opties.map(o => voor(o).length));
    const kies = o => doe(async () => { const { error } = await db.from('groep_voorstellen').update({ gekozen: o }).eq('id', v.id); if (error) throw error; await laadPlan(g.id); await laadGroepAgenda(); toast('Gekozen. Het staat in ieders agenda.'); });
    const mag = kanWeg(g, v), acties = () => [...(!v.gekozen && mag ? v.opties.map(o => ['Kies ' + hoofdMoment(o), () => kies(o)]) : []), mag && ['Verwijderen', () => grWeg('groep_voorstellen', v.id), true]].filter(Boolean);
    return el('div', 'gvoorstel', el('div', 'gvkop', el('b', '', v.titel), mag ? meerKnop(acties, v.titel) : null),
      v.gekozen ? el('div', 'stemrij gekozen_', teken_('vink'), el('b', '', hoofdMoment(v.gekozen)), el('span', '', 'staat in je agenda')) : null,
      ...(v.gekozen ? [] : v.opties.map(o => {
        const wie = voor(o), ik = mijn.includes(o), b = knop('stemrij' + (ik ? ' aan' : ''), () => { v.stemmen = { ...st, [gr.ik]: ik ? mijn.filter(x => x !== o) : [...mijn, o] }; verversPaneel(); doe(async () => { const { error } = await db.rpc('groep_stem', { p_id: v.id, p_opties: v.stemmen[gr.ik] }); if (error) { v.stemmen = st; throw error; } }); },
          el('b', '', hoofdMoment(o)), el('span', 'stapel_', ...wie.slice(0, 3).map(u => persoon(u, 'mini_'))), el('span', 'stemtal' + (wie.length === meest ? ' meest' : ''), String(wie.length)));
        b.setAttribute('aria-pressed', ik); zegNaam(b, wie.length === 1 ? 'stem' : 'stemmen', ik && 'jij kan'); return b;
      })));
  };
  const linkRij = x => { const a = el('a', 'glink', icoonTegel('M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1', 'zacht'), el('span', 'groei', el('b', '', x.titel), el('span', 'knip', `${x.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}, van ${naamVan(x.door)}`))); a.href = veilig(x.url) ? x.url : '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; return el('div', 'glinkrij', a, meerKnop(() => [['Link kopiëren', () => kopieer(x.url, 'Gekopieerd.')], kanWeg(g, x) && ['Verwijderen', () => grWeg('groep_links', x.id), true]], x.titel)); };
  const notRij = n => el('div', 'glinkrij', knop('glink', () => toonGedeeld(g, n), icoonTegel('M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', 'zacht'), el('span', 'groei', el('b', '', n.titel || 'Zonder titel'), el('span', 'knip', [n.vak && vakKaal(n.vak), n.modus === 'bewerken' ? 'samen bewerken' : `van ${naamVan(n.door)}`].filter(Boolean).join(', ')))), meerKnop(() => [['Openen', () => toonGedeeld(g, n)], kanWeg(g, n) && ['Verwijderen', () => grWeg('gedeelde_notities', n.id), true]], n.titel));
  const erbij = knop('deelknop', () => openMenu(erbij.getBoundingClientRect(), [['Link', () => nieuweLink(g)], ['Samenvatting uit je notities', () => deelNotitie(g)]], erbij), '+ Toevoegen'); erbij.setAttribute('aria-haspopup', 'menu');
  return [deel('Taken', plusKnop('Taak', () => nieuweTaak(g)), ...(taken.length ? taken.map(taakRij_) : [el('p', 'glegetekst', 'Verdeel het werk en leg deadlines vast.')])),
    deel('Samenkomen', plusKnop('Voorstel', () => nieuwVoorstel(g)), ...(grPlan.voorstellen.length ? grPlan.voorstellen.map(voorstel) : [el('p', 'glegetekst', 'Stel enkele momenten voor. Elk lid geeft aan wanneer het past.')])),
    deel('Links en notities', erbij, ...(grPlan.links.length + grPlan.notities.length ? [...grPlan.links.map(linkRij), ...grPlan.notities.map(notRij)] : [el('p', 'glegetekst', 'Een document, een presentatie of een samenvatting die iedereen nodig heeft.')]))];
}
const lokaalDag = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- bestanden ----------
const gbSoort = b => soortBestand({ naam: b.naam, soort: b.mime || '' });
const gbTegel = b => { const s = gbSoort(b), t = el('span', 'vt bestandvt b-' + s, ikoon(BESTANDTEKEN[s])); t.setAttribute('aria-hidden', 'true'); return t; };
function grChip(b) { const k = knop('bestandstuk', () => grOpen(b), gbTegel(b), el('span', 'groei', el('b', 'knip', b.naam), el('small', '', grGrootte(b.grootte)))); k.title = b.naam; return k; }
function gbRij(g, b) {
  const wie = [b.door === gr.ik ? 'Jij' : gr.namen[b.door] || 'Iemand', wanneerKort(b.aangemaakt), grGrootte(b.grootte)].join(', ');
  const k = knop('glink', () => grOpen(b), gbTegel(b), el('span', 'groei', el('b', 'knip', b.naam), el('span', 'knip', wie))); k.title = b.naam;
  return el('div', 'glinkrij', k, meerKnop(() => [['Openen', () => grOpen(b)], b.door !== gr.ik && ['Melden', () => melden('bestand', b.id)], kanWeg(g, b) && ['Verwijderen', () => grBestandWeg(g, b), true]], b.naam));
}
function bestandDelen(g) {
  if (gr.bstG !== g.id) { if (gr.bstLaadt !== g.id) { gr.bstLaadt = g.id; laadBestanden(g.id).then(() => { gr.bstG = g.id; gr.bstLaadt = null; if (isSamen()) verversPaneel(); }, e => { gr.bstLaadt = null; meldFout('Bestanden laden mislukt: ' + e.message); }); } return [el('div', 'gskel', el('i'), el('i'), el('i'))]; }
  const l = gr.bst || [], foto = l.filter(grIsBeeld), rest = l.filter(b => !grIsBeeld(b));
  return [deel('Bestanden', plusKnop('Bestand', () => kiesBestanden(x => grVoegToe(g, x, {}))), ...(rest.length ? rest.map(b => gbRij(g, b)) : [el('p', 'glegetekst', foto.length ? 'Nog geen documenten.' : 'Pdf, foto of document, tot 25 MB per bestand. Wat je in de chat stuurt, komt hier ook.')])),
    foto.length ? deel(foto.some(grIsVideo) ? (foto.some(grIsFoto) ? 'Foto’s en video’s' : 'Video’s') : 'Foto’s', String(foto.length), el('div', 'gfotos', ...foto.map(b => metMenu(grFoto(b, true), () => [['Openen', () => grOpen(b)], b.door !== gr.ik && ['Melden', () => melden('bestand', b.id)], kanWeg(g, b) && ['Verwijderen', () => grBestandWeg(g, b), true]])))) : null].filter(Boolean);
}

// ---------- leden en opties ----------
const toonCode = c => c.length === 8 ? c.slice(0, 4) + ' ' + c.slice(4) : c;
const zetStil = (g, stil) => doe(async () => { const { error } = await db.from('groep_leden').update({ stil }).eq('groep_id', g.id).eq('user_id', gr.ik); if (error) throw error; grMij(g).stil = stil; toast(stil ? 'Meldingen uit voor deze groep.' : 'Meldingen aan voor deze groep.'); });
async function groepWeg(g) {
  const eigenaar = g.eigenaar === gr.ik; if (!await bevestig(eigenaar ? 'Deze groep voor iedereen verwijderen? De berichten en bestanden zijn dan weg.' : g.klas && (gr.leden[g.id] || []).length < 2 ? 'Je bent de laatste. Verlaat je de klasgroep, dan zijn de berichten en bestanden weg.' : g.klas ? 'Je klasgroep verlaten? Terugkomen kan enkel als een klasgenoot je weer toelaat.' : 'Deze groep verlaten?', eigenaar ? 'Verwijderen' : 'Verlaten', eigenaar)) return;
  doe(async () => { const r = eigenaar ? await db.from('groepen').delete().eq('id', g.id) : await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', gr.ik); if (r.error) throw r.error; if (g.klas) await bewaarInst({ klasgroep: `${g.school}:${g.klas.replace('demo:', '')}` }); gr.open = gr.laatst = gr.vak = null; gr.tab = 'chat'; await laadGroepen(); await laadRecent(); await laadGroepAgenda(); });
}
const groepActies = g => [['Code delen', () => codeVenster(g)], [grMij(g)?.stil ? 'Meldingen aanzetten' : 'Meldingen uitzetten', () => zetStil(g, !grMij(g)?.stil)], ['Groep melden', () => melden('groep', g.id)], [g.eigenaar === gr.ik ? 'Groep verwijderen' : 'Groep verlaten', () => groepWeg(g), true]];
function ledenDelen(g) {
  const ik = grMij(g), leden = (gr.leden[g.id] || []).slice().sort((a, b) => (b.user_id === gr.ik) - (a.user_id === gr.ik) || (gr.namen[a.user_id] || '').localeCompare(gr.namen[b.user_id] || '', 'nl')), eigenaar = g.eigenaar === gr.ik;
  const kop = knop('codeknop', e => kopieer(g.code, 'Code gekopieerd.', e.currentTarget), 'Kopiëren');
  const schakel = knop('gschakel', () => zetStil(g, !ik?.stil), el('span', 'groei', 'Meldingen'), el('i', 'schuifje')); schakel.setAttribute('role', 'switch'); schakel.setAttribute('aria-checked', !ik?.stil);
  const lees = knop('gschakel', () => doe(async () => { await bewaarInst({ leesbevestiging: !toontGezien() }); toast(toontGezien() ? 'Anderen zien weer wanneer je iets gezien hebt.' : 'Anderen zien niet meer wanneer je iets gezien hebt.'); }), el('span', 'groei', el('span', '', 'Leesbevestigingen'), el('small', '', 'Geldt voor al je gesprekken')), el('i', 'schuifje')); lees.setAttribute('role', 'switch'); lees.setAttribute('aria-checked', toontGezien());
  const uit = x => async () => { if (await bevestig(`${gr.namen[x.user_id] || 'Deze persoon'} uit de groep verwijderen? De groep krijgt een nieuwe code, en terugkomen kan enkel als jij het toelaat.`, 'Uit de groep')) doe(async () => { const { error } = await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', x.user_id); if (error) throw error; await laadGroepen(); toast('Uit de groep verwijderd. Er is een nieuwe code.'); }); };
  const geweerd = eigenaar ? (gr.geweerd || []).filter(x => x.groep_id === g.id) : [], weer = x => { const k = knop('deelknop', () => metSlot(k, () => doe(async () => { const { error } = await db.rpc('groep_laat_toe', { p_groep: g.id, p_user: x.user_id }); if (error) throw error; await laadGroepen(); toast(`${x.naam} kan weer binnen met de code.`); })), 'Opnieuw toelaten'); k.setAttribute('aria-label', `${x.naam} weer toelaten`); return k; };
  return [el('div', 'codekaart', el('div', 'groei', el('span', '', 'Code van de groep'), el('b', '', toonCode(g.code))), kop), schakel, lees,
    deel('Leden', String(leden.length), ...leden.map(x => el('div', 'glid', persoon(x.user_id), el('b', 'groei', x.user_id === gr.ik ? `${inst.naam || gr.namen[x.user_id] || 'Jij'}, jij` : gr.namen[x.user_id] || 'Onbekend'), x.user_id === g.eigenaar ? el('small', '', 'beheert de groep') : null,
      x.user_id === gr.ik ? null : meerKnop(() => [['Blokkeren', () => blokkeer(x.user_id), true], eigenaar && ['Uit de groep verwijderen', uit(x), true]], gr.namen[x.user_id])))),
    geweerd.length ? deel('Uit de groep verwijderd', '', ...geweerd.map(x => el('div', 'glid', rondje(x.naam), el('b', 'groei', x.naam), weer(x)))) : null,
    el('div', 'gvoet', knop('', () => melden('groep', g.id), 'Groep melden'), knop('rood', () => groepWeg(g), eigenaar ? 'Groep verwijderen' : 'Groep verlaten'))].filter(Boolean);
}

// ---------- een bericht van Smartschool lezen ----------
const berichtActies_ = b => [['Tekst kopiëren', () => kopieer(`${b.onderwerp || ''}\n\n${b.tekst || ''}`.trim(), 'Gekopieerd.')], aan('agenda') && !BEKIJK && ['Taak maken', () => bewerk('agenda', null, { soort: 'taak', naam: (b.onderwerp || '').slice(0, 120) })],
  !BEKIJK && !ligtVast(b) && ['Aanpassen', () => bewerk('bericht', b)], !BEKIJK && ligtVast(b) && aan('melden') && ['Fout melden', () => meldVenster('bericht', b)]];
// Bijlagen van Smartschool: openen gebeurt in Gradus zelf (school.js).
const bijlagenVan = b => (Array.isArray(b.bijlagen) ? b.bijlagen : []).filter(f => f?.naam && veilig(f.url));
const KLIP = 'M19 11.500l-7.500 7.500a4.600 4.600 0 01-6.500-6.500L13 4.500a3.100 3.100 0 014.400 4.400l-7.700 7.700a1.500 1.500 0 01-2.200-2.200L14.500 7.500';
function bijlageRij(f, b) {
  const s = extVan(f), a = buiten('', f.url, 'bestandopen');
  a.append(gbTegel(f), el('span', 'groei', el('b', '', f.naam), el('span', '', [EXTNAAM[s] || (s === 'link' ? f.soort : s.toUpperCase()), f.kb && grGrootte(f.kb * 1024)].filter(Boolean).join(', '))), ikoon('M9.500 5l7 7-7 7'));
  if (isSchoolBestand(f)) schoolLink(a, schoolVanBijlage(f, b)); a.setAttribute('aria-label', `${f.naam} openen`); return el('div', 'bestandrij', a);
}
function bijlagenBlok(b) {
  const l = bijlagenVan(b), n = l.length || +b.bijlageAantal || 0; if (!n) return null;
  return l.length ? deel(n === 1 ? 'Bijlage' : 'Bijlagen', n > 1 ? String(n) : '', ...l.map(f => bijlageRij(f, b)))
    : el('p', 'bijlagenoot', `Bij dit bericht ${n === 1 ? 'zit 1 bijlage' : `zitten ${n} bijlagen`}. ${b.ongelezen ? 'Je ziet ze hier zodra je het bericht in Smartschool gelezen hebt.' : 'Je ziet ze hier na de volgende keer ophalen.'}`);
}
function berichtDelen(b) {
  const d = opTijd(b.datum), tijd = d && !isNaN(d) ? `${chatDag(d)} om ${uurVan(d)}` : '';
  const lijf = el('div', 'leestekst'); if (b.tekst) for (const p of b.tekst.split(/\n{2,}/)) { const x = metLinks(p); lijf.append(el('p', '', x)); }
  else lijf.append(el('p', 'zacht_', b.ongelezen ? 'Nog ongelezen in Smartschool. Gradus opent het niet, zodat het daar ongelezen blijft.' : 'De tekst van dit bericht is niet opgehaald.'));
  return [el('div', 'leeskop', rondje(b.van), el('div', 'groei', el('b', '', b.van || 'Smartschool'), el('span', '', tijd)), meerKnop(() => berichtActies_(b), b.onderwerp)), smal() ? null : el('h3', 'leestitel', b.onderwerp || '(geen onderwerp)'), lijf, bijlagenBlok(b)].filter(Boolean);
}

// ---------- vensters: nieuwe groep, code, toetreden ----------
// ---------- het toetsenbord op gsm ----------
// iOS duwt anders de hele pagina omhoog: de kop verdwijnt en er blijft een gat. Daarom krimpt het gesprek zelf, op het moment dat je
// tikt, met de hoogte van de vorige keer. Zo staat het veld al boven het toetsenbord en hoeft iOS niets te verschuiven.
let kbHoogte = 0; try { kbHoogte = Number(localStorage.getItem('gradus-kb')) || 0; } catch (_) {}
const kbNu = () => window.visualViewport ? Math.max(0, Math.round(innerHeight - visualViewport.height * visualViewport.scale)) : 0;
const chatTypt = () => !!gr.vak && document.activeElement === gr.vak.tekst && gr.vak.tekst.isConnected;
function zetKb(h) {
  const r = document.documentElement; r.style.setProperty('--kbh', h + 'px'); r.classList.toggle('chattypt', h > 0);
  // Stond je onderaan, dan blijf je onderaan terwijl het gesprek krimpt of groeit.
  const v = gr.vak; if (!v || !v.onder && !v.volgt) return;
  clearTimeout(v.volgt); v.kijk ||= new ResizeObserver(() => { if (v.volgt) v.lijst.scrollTop = v.lijst.scrollHeight; }); v.kijk.observe(v.lijst);
  v.volgt = setTimeout(() => { v.volgt = 0; v.kijk.disconnect(); if (v.lijst.isConnected) { v.lijst.scrollTop = v.lijst.scrollHeight; v.onder = true; } }, 420); v.lijst.scrollTop = v.lijst.scrollHeight;
}
function volgKb() {
  const vv = visualViewport, kb = kbNu(), typt = chatTypt(); document.documentElement.style.setProperty('--vvt', (typt ? Math.max(0, Math.round(vv.offsetTop)) : 0) + 'px');
  if (kb > 120 && typt) { if (kb !== kbHoogte) { kbHoogte = kb; try { localStorage.setItem('gradus-kb', kb); } catch (_) {} } zetKb(kb); if (scrollY > 0) scrollTo(0, 0); }
  else if (!typt && kb < 120 && document.documentElement.classList.contains('chattypt')) zetKb(0);
}
// Een knop naast het tekstvak: op gsm neemt een tik de focus niet over, want dan sluit het toetsenbord en verschuift alles.
function houdKlavier(k, doe_) {
  k.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); k.classList.add('in_'); }, { passive: false });
  k.addEventListener('touchcancel', () => k.classList.remove('in_'));
  k.addEventListener('touchend', e => { k.classList.remove('in_'); const t = e.changedTouches[0], b = k.getBoundingClientRect(); if (e.cancelable) e.preventDefault(); if (t.clientX > b.left - 12 && t.clientX < b.right + 12 && t.clientY > b.top - 12 && t.clientY < b.bottom + 12) doe_(); });
}
function opentKlavier(tekst) {
  if (!smal() || !matchMedia('(pointer:coarse)').matches) return;
  let start = null;
  tekst.addEventListener('touchstart', e => { start = document.activeElement === tekst ? null : e.touches[0].clientY; }, { passive: true });
  tekst.addEventListener('touchend', e => {
    if (start === null || Math.abs(e.changedTouches[0].clientY - start) > 10) return; start = null; e.preventDefault();
    const kb = kbHoogte || Math.round(innerHeight * .46);
    // Op het moment van de focus staat het veld waar het straks komt; een beeldje later staat het weer op zijn plaats.
    tekst.style.opacity = 0; tekst.style.transform = `translateY(${-kb}px)`; tekst.focus({ preventScroll: true }); zetKb(kb);
    requestAnimationFrame(() => { tekst.style.transform = tekst.style.opacity = ''; });
    setTimeout(() => { if (chatTypt() && kbNu() < 120) zetKb(0); }, 900); // een los toetsenbord: niets krimpen
  });
  // Even wachten: tik je op iets anders, dan mag dat niet onder je vinger wegschuiven voor je tik telt.
  tekst.addEventListener('blur', () => setTimeout(() => { if (chatTypt()) return; zetKb(0); document.documentElement.style.setProperty('--vvt', '0px'); }, 160));
}
if (window.visualViewport) for (const t of ['resize', 'scroll']) visualViewport.addEventListener(t, volgKb);
