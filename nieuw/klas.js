// De klasgroep: vul je je klas in, dan vraagt Gradus toegang tot de groep van die klas op je school. Een klasgenoot laat je toe.
const HOED = 'M3 9l9-4 9 4-9 4zM7 11v5c3 2.500 7 2.500 10 0v-5', KLOK_ = 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18';
const klasSleutel = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 30);
const klasNaam = () => String(inst.klas || '').trim().toUpperCase();
const klasId = () => `${inst.school}:${klasSleutel(inst.klas)}`;
const klasKan = () => metGroepen() && !!inst.ingesteld && inst.niveau === 'secundair' && !!inst.school && !!klasSleutel(inst.klas);
const klasGroep = () => gr.lijst.find(g => g.klas);
const klasZelfde = g => !!g && g.school === inst.school && g.klas.replace('demo:', '') === klasSleutel(inst.klas);
// Hoe ver sta je? wacht: gevraagd, nee: geweigerd, kaart: nog niets gedaan, null: niets te tonen.
function klasStand() {
  if (!klasKan() || !gr.geladen || klasZelfde(klasGroep())) return null;
  const v = (gr.vragen || []).filter(x => x.user_id === gr.ik && klasSleutel(x.klas) === klasSleutel(inst.klas)).sort((a, b) => b.aangemaakt.localeCompare(a.aangemaakt))[0];
  if (v?.status === 'wacht') return { s: 'wacht', v };
  if (inst.klasgroep === klasId()) return null; // je koos zelf om niet mee te doen
  if (v?.status === 'geweigerd') { const op = new Date(new Date(v.beslist_op).getTime() + 864e5); return op > new Date() ? { s: 'nee', v, op } : { s: 'kaart', wissel: klasGroep(), weer: true }; }
  return { s: 'kaart', wissel: klasGroep() };
}
const vragenVan = g => g?.klas ? (gr.vragen || []).filter(x => x.groep_id === g.id && x.status === 'wacht' && x.user_id !== gr.ik) : [];
const klasTegel = (d, klas = '') => { const n = el('span', 'ktegel ' + klas, ikoon(d)); n.setAttribute('aria-hidden', 'true'); return n; };
const klasTel = async (school, klas) => { const { data, error } = await db.rpc('klas_info', { p_school: school, p_klas: klas }); return error || typeof data !== 'number' ? null : data; };
const klasZin = n => n === null ? 'Een klasgenoot keurt je aanvraag goed.' : !n ? 'Je bent de eerste. Klasgenoten kunnen er later bij.' : `${telTekst(n, 'klasgenoot', 'klasgenoten')}. Een klasgenoot keurt je aanvraag goed.`;

// ---------- vragen, intrekken, laten zitten ----------
async function klasVraag(wissel = false, stil = false) {
  const { data, error } = await db.rpc('klas_vraag', { p_wissel: !!wissel }); if (error) throw error;
  if (inst.klasgroep) await bewaarInst({ klasgroep: '' }); await laadGroepen(); await laadRecent().catch(() => {});
  if (stil) return data;
  if (data.status === 'lid') { openGroep(data.groep); toast(data.eerste ? 'Je klasgroep staat klaar.' : 'Je bent lid van je klasgroep.'); }
  else if (data.status === 'wacht') { gr.wacht = !smal(); toast('Aanvraag verstuurd. Je klas krijgt een melding.'); } return data;
}
const klasNiet = () => doe(async () => { await bewaarInst({ klasgroep: klasId() }); gr.wacht = false; });
const klasIntrek = () => doe(async () => { const { error } = await db.rpc('klas_intrek'); if (error) throw error; await bewaarInst({ klasgroep: klasId() }); gr.wacht = false; await laadGroepen(); toast('Je aanvraag is ingetrokken. Opnieuw aanvragen kan bij Instellingen, Profiel.'); });
function openKlasWacht() { if (smal() && !gr.open) lijstStand = schuiver().scrollTop; gr.open = null; gr.wacht = true; scherm = 'groepen'; detail = false; teken(); if (smal()) naarHoogte(0); }

// ---------- in de lijst van Samen ----------
function klasKaart() {
  const s = klasStand(); if (s?.s !== 'kaart') return null; const w = s.wissel, id = klasId(), n = gr.klasTel?.id === id ? gr.klasTel.n : null;
  const zin = n => w ? `Je verlaat dan ${w.naam}` : n === 0 ? 'Je bent de eerste van je klas' : n ? `${telTekst(n, 'klasgenoot zit', 'klasgenoten zitten')} er al` : 'Een klasgenoot keurt je aanvraag goed', sub = el('span', 'knip', zin(n));
  if (!w && gr.klasTel?.id !== id) klasTel(inst.school, inst.klas).then(n => { gr.klasTel = { id, n }; if (sub.isConnected) sub.textContent = zin(n); });
  return knop('klasrij', () => klasVenster(w), klasTegel(HOED), el('span', 'groei', el('b', '', w ? 'Klasgroep wijzigen' : 'Deelnemen aan je klasgroep'), sub), ikoon(TEKEN.pijl));
}
function klasVenster(w) {
  const eerste = !w && gr.klasTel?.id === klasId() && gr.klasTel.n === 0;
  vormVenster({ klein: true, kleur: '#FFC629', titel: w ? 'Klasgroep wijzigen' : 'Deelnemen aan je klasgroep', sub: klasNaam(), inhoud: [el('p', 'klasuit', w ? `Je verlaat dan ${w.naam}. Een klasgenoot uit je nieuwe klas keurt je aanvraag goed.` : eerste ? 'Je bent de eerste van je klas. Klasgenoten kunnen er later bij.' : 'Je klas krijgt een melding. Na goedkeuring heb je toegang tot de chat.'), knop('deelknop', () => { nfDicht(); klasNiet(); }, 'Niet meer tonen')], sluitTekst: 'Later', bewaar: eerste ? 'Groep starten' : w ? 'Wisselen' : 'Toegang aanvragen', opslaan: () => doe(async () => { await klasVraag(!!w); nfDicht(); }) });
}
function klasRij(o) {
  const s = klasStand(); if (!s || s.s === 'kaart') return null; const nee = s.s === 'nee';
  const k = knop('gesprek', openKlasWacht, klasTegel(HOED), el('span', 'groei', el('b', '', s.v.klas), el('span', 'knip', nee ? 'Je aanvraag is geweigerd' : 'Een klasgenoot keurt je aanvraag goed')), el('span', 'klabel' + (nee ? ' nee_' : ''), nee ? 'Geweigerd' : 'Wacht')); if (o?.w) k.setAttribute('aria-current', 'true'); return k;
}
// Het gesprek zolang je er nog niet in mag.
function klasWacht(s) {
  const nee = s.s === 'nee'; return el('div', 'kwacht', klasTegel(nee ? 'M6 6l12 12M18 6L6 18' : KLOK_, 'groot_'), el('h3', '', nee ? 'Nog geen toegang' : 'Aanvraag in behandeling'),
    el('p', '', nee ? `Je aanvraag is geweigerd. Vanaf ${new Date(s.op).toLocaleDateString('nl-BE', { weekday: 'long' })} om ${uurVan(s.op)} kan je opnieuw toegang aanvragen.` : `Na goedkeuring door een klasgenoot heb je hier toegang tot de chat van ${s.v.klas}.`),
    nee ? knop('knop stil', klasNiet, 'Niet meer tonen') : knop('knop stil', klasIntrek, 'Aanvraag intrekken'));
}

// ---------- in de chat: iemand wil erbij ----------
function klasVragen(g) {
  const l = vragenVan(g); if (!l.length) return null; const x = l[0], r = rondje(x.naam);
  const antwoord = (ja, k) => metSlot(k, () => doe(async () => {
    const { data, error } = await db.rpc('klas_antwoord', { p_groep: g.id, p_user: x.user_id, p_ja: ja }); if (error) throw error;
    await laadGroepen(); if (gr.vak?.g === g.id) gr.vak.vraagt(); laadNotis?.()?.catch?.(() => {}); toast(data === 'toegelaten' ? `${x.naam} is toegevoegd aan de klasgroep.` : data === 'geweigerd' ? `${x.naam} is geweigerd.` : 'Deze aanvraag is al ingetrokken.');
  }));
  const ja = knop('', () => antwoord(true, ja), 'Toelaten'), nee = knop('', async () => { if (await bevestig(`${x.naam} weigeren? Opnieuw aanvragen kan pas morgen.`, 'Weigeren', true)) antwoord(false, nee); }, 'Weigeren');
  return el('section', 'kaartk vraag_', el('div', 'rijk', r, el('div', '', el('b', '', `${x.naam} vraagt toegang tot de klasgroep`), el('p', '', l.length > 1 ? `Laat enkel personen toe die je kent. Nog ${telTekst(l.length - 1, 'vraag', 'vragen')} hierna.` : 'Laat enkel personen toe die je kent.'))), el('div', 'kduo', ja, nee));
}

// ---------- bij de eerste instelling, onder je klas ----------
function klasInstel(w) {
  w.klasgroep ??= true; const sub = el('p', '', klasZin(null)), vlak = el('button', 'kaartk kschakel', el('div', 'rijk', klasTegel(HOED), el('div', '', el('b', '', 'Word lid van je klasgroep'), sub), el('i', 'schuifje')));
  vlak.type = 'button'; vlak.setAttribute('role', 'switch'); let nr = 0, tijd;
  const zet = () => { vlak.setAttribute('aria-checked', w.klasgroep); if (!w.klasgroep) sub.textContent = 'Je bent niet toegevoegd aan de groep. Dat kan later nog via Samen.'; };
  const kijk = async () => { const n = ++nr, t = await klasTel(w.school, w.klas); if (n === nr && w.klasgroep) sub.textContent = klasZin(t); };
  vlak.onclick = () => { w.klasgroep = !w.klasgroep; zet(); if (w.klasgroep) { sub.textContent = klasZin(null); kijk(); } };
  const toon = () => { const k = !!klasSleutel(w.klas); clearTimeout(tijd); if (k && vlak.hidden && !rustig() && vlak.isConnected) vlak.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' }); vlak.hidden = !k; if (k && w.klasgroep) tijd = setTimeout(kijk, 350); };
  vlak.hidden = !klasSleutel(w.klas); zet(); toon(); return { vlak, toon };
}

// ---------- bij Profiel, Mijn gegevens ----------
function klasProfiel() {
  if (!klasKan() || !gr.geladen) return null; const g = klasGroep(), s = klasStand(), ik_ = klasZelfde(g);
  return ik_ ? irij('Klasgroep', `Lid van ${g.naam}`, iknop('Open', () => openGroep(g.id))) : s?.s === 'wacht' ? irij('Klasgroep', 'Je aanvraag wacht op goedkeuring', iknop('Bekijken', openKlasWacht))
    : s?.s === 'nee' ? irij('Klasgroep', 'Je aanvraag is geweigerd', iknop('Bekijken', openKlasWacht)) : irij('Klasgroep', g ? `Nog lid van ${g.naam}` : 'Je bent nog geen lid', iknop(g ? 'Wisselen' : 'Toegang aanvragen', () => doe(async () => { const r = await klasVraag(!!g); if (r.status === 'wacht') openKlasWacht(); })));
}
