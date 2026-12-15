// Groepen en chat: klassen, groepjes en privéchats, enkel via een uitnodigingscode.
var gr = { geladen: false, lijst: [], leden: {}, namen: {}, open: null, berichten: [], kanaal: null, ik: null };
const SOORTGR = { klas: 'Klas', groep: 'Groepje', prive: 'Privé' };

async function laadGroepen() {
  const { data: u } = await db.auth.getUser(); gr.ik = u.user?.id;
  if (inst.naam) await db.from('profielen').upsert({ user_id: gr.ik, naam: inst.naam.slice(0, 40) });
  const [g, l] = await Promise.all([db.from('groepen').select('id,naam,soort,code,eigenaar').order('aangemaakt'), db.from('groep_leden').select('groep_id,user_id,rol,stil')]);
  if (g.error || l.error) throw new Error((g.error || l.error).message);
  gr.lijst = g.data; gr.leden = {};
  for (const x of l.data) (gr.leden[x.groep_id] ||= []).push(x);
  const ids = [...new Set(l.data.map(x => x.user_id))];
  const { data: p } = ids.length ? await db.from('profielen').select('user_id,naam').in('user_id', ids) : { data: [] };
  gr.namen = Object.fromEntries((p || []).map(x => [x.user_id, x.naam]));
  gr.geladen = true;
}
const grNaam = g => g.soort === 'prive' ? (gr.leden[g.id] || []).filter(x => x.user_id !== gr.ik).map(x => gr.namen[x.user_id]).filter(Boolean)[0] || 'Privéchat' : g.naam;
const grMij = g => (gr.leden[g.id] || []).find(x => x.user_id === gr.ik);
const kopieer = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Kopieer zelf: ' + t); } };

function groepenScherm() {
  if (BEKIJK) return [leeg('Groepen zijn privé en worden hier niet getoond.')];
  if (!gr.geladen) { laadGroepen().then(() => teken(), e => { gr.geladen = true; meldFout('Groepen laden mislukt: ' + e.message); teken(); }); return [leeg('Laden…')]; }
  const g = gr.lijst.find(x => x.id === gr.open);
  if (g) return chatScherm(g);
  gr.open = null;
  const rij = g => knop('item', () => { gr.open = g.id; gr.berichten = []; teken(); }, el('span', 'groei', el('b', '', grNaam(g)), el('small', 'mut', `${SOORTGR[g.soort]} · ${(gr.leden[g.id] || []).length} ${(gr.leden[g.id] || []).length === 1 ? 'lid' : 'leden'}`)), el('span', 'mut', '›'));
  return [
    el('div', 'knoppen', knop('knop', () => nieuweGroep(), '+ Nieuwe groep'), knop('knop stil', () => toetreden(), 'Toetreden met code')),
    gr.lijst.length ? el('div', 'kaart lijst', ...gr.lijst.map(rij)) : kaart(null, leeg('Nog geen groepen. Maak er een, of vul een code in van een klasgenoot.'))];
}
function nieuweGroep() {
  let soort = 'groep';
  const naam = el('input'); Object.assign(naam, { maxLength: 60, placeholder: 'bv. 5BTCSW1 of Groepswerk fysica', required: true });
  const keuze = el('div', 'keuzes', ...Object.entries({ klas: ['Klas', 'Voor je hele klas.'], groep: ['Groepje', 'Voor groepswerk of een studiegroep.'], prive: ['Privéchat', 'Eén persoon die je uitnodigt.'] }).map(([k, [t, u]]) => {
    const b = knop('keus' + (k === soort ? ' gekozen' : ''), () => { soort = k; keuze.querySelectorAll('.keus').forEach(x => x.classList.toggle('gekozen', x === b)); label.hidden = k === 'prive'; naam.required = k !== 'prive'; }, el('b', '', t), el('small', 'mut', u)); return b; }));
  const label = el('label', '', 'Naam', naam);
  const kop = el('h3', '', 'Nieuwe groep'); kop.id = 'vtitel';
  const form = el('form', '', kop, keuze, label, el('p', 'mut', 'Je krijgt een code. Enkel wie die code invult, komt erin. Je kan altijd iemand verwijderen of blokkeren.'),
    el('div', 'knoppen', el('button', 'knop', 'Aanmaken'), knop('knop stil', () => $('venster').close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => {
    const { data, error } = await db.rpc('groep_maak', { p_naam: soort === 'prive' ? 'Privéchat' : naam.value, p_soort: soort }); if (error) throw error;
    await laadGroepen(); gr.open = data.id; $('venster').close(); codeVenster(data.code);
  }); };
  venster(form);
}
function codeVenster(code) {
  const kop = el('h3', '', 'Deel deze code'); kop.id = 'vtitel';
  venster(el('div', '', kop, el('p', 'groot code', code), el('p', 'mut', 'Stuur de code naar wie erbij mag. Ze vullen die in bij Groepen, Toetreden met code.'),
    el('div', 'knoppen', knop('knop', () => kopieer(code, 'Code gekopieerd'), 'Kopieer'), knop('knop stil', () => $('venster').close(), 'Sluiten'))));
}
function toetreden() {
  const i = el('input'); Object.assign(i, { maxLength: 12, placeholder: 'bv. 3F9A12BC', required: true, autocapitalize: 'characters', autocomplete: 'off' });
  const kop = el('h3', '', 'Toetreden met code'); kop.id = 'vtitel';
  const form = el('form', '', kop, el('label', '', 'Code', i), el('div', 'knoppen', el('button', 'knop', 'Toetreden'), knop('knop stil', () => $('venster').close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => {
    const { data, error } = await db.rpc('groep_toetreden', { p_code: i.value }); if (error) throw error;
    await laadGroepen(); gr.open = data.id; $('venster').close();
  }); };
  venster(form);
}

// ---------- chat ----------
async function laadBerichten(id) {
  const { data, error } = await db.from('berichten').select('id,user_id,tekst,aangemaakt,verwijderd').eq('groep_id', id).order('id', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  if (gr.open !== id) return;
  gr.berichten = data.reverse();
  const onbekend = [...new Set(gr.berichten.map(b => b.user_id))].filter(u => !gr.namen[u]);
  if (onbekend.length) { const { data: p } = await db.from('profielen').select('user_id,naam').in('user_id', onbekend); for (const x of p || []) gr.namen[x.user_id] = x.naam; }
}
function chatScherm(g) {
  const lijst = el('div', 'chatlijst'); lijst.setAttribute('role', 'log'); lijst.setAttribute('aria-live', 'polite');
  const vul = () => {
    if (!lijst.isConnected && lijst.dataset.klaar) return;
    const onder = lijst.scrollHeight - lijst.scrollTop - lijst.clientHeight < 80 || !lijst.dataset.klaar;
    lijst.replaceChildren(...(gr.berichten.length ? gr.berichten.filter(b => !b.verwijderd).map(b => {
      const eigen = b.user_id === gr.ik, k = el('div', 'bericht' + (eigen ? ' eigen' : ''),
        !eigen && el('small', 'wie', gr.namen[b.user_id] || 'Onbekend'), el('span', 'tekst', b.tekst),
        el('small', 'tijd mut', new Date(b.aangemaakt).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })));
      k.append(knop('bmeer', () => berichtMenu(b, g), '⋯')); k.lastChild.ariaLabel = 'Meer over dit bericht'; return k;
    }) : [leeg('Nog geen berichten. Zeg hallo.')]));
    lijst.dataset.klaar = '1'; if (onder) lijst.scrollTop = lijst.scrollHeight;
  };
  laadBerichten(g.id).then(vul, e => meldFout('Berichten laden mislukt: ' + e.message));
  if (gr.kanaal?.g !== g.id) {
    if (gr.kanaal) db.removeChannel(gr.kanaal.c);
    const c = db.channel('chat-' + g.id).on('postgres_changes', { event: '*', schema: 'public', table: 'berichten', filter: `groep_id=eq.${g.id}` }, () => laadBerichten(g.id).then(vul, () => {})).subscribe();
    gr.kanaal = { g: g.id, c };
  }
  const tekst = el('textarea'); Object.assign(tekst, { rows: 1, maxLength: 2000, placeholder: 'Schrijf een bericht', ariaLabel: 'Bericht' });
  const stuur = el('button', 'knop', 'Stuur');
  const form = el('form', 'chatvorm', tekst, stuur);
  tekst.oninput = () => { tekst.style.height = 'auto'; tekst.style.height = Math.min(tekst.scrollHeight, 120) + 'px'; };
  tekst.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async e => {
    e.preventDefault(); const t = tekst.value.trim(); if (!t) return;
    stuur.disabled = true;
    const { error } = await db.from('berichten').insert({ groep_id: g.id, user_id: gr.ik, tekst: t });
    stuur.disabled = false;
    if (error) return meldFout(/row-level|policy/i.test(error.message) ? 'Dit bericht kan niet verstuurd worden (geblokkeerd of je zit niet meer in de groep).' : 'Niet gelukt: ' + error.message);
    tekst.value = ''; tekst.oninput(); await laadBerichten(g.id); vul(); lijst.scrollTop = lijst.scrollHeight;
  };
  const mij = grMij(g), eigenaar = g.eigenaar === gr.ik;
  return [el('article', 'kaart chat', el('div', 'rij', knop('terug', () => { gr.open = null; if (gr.kanaal) { db.removeChannel(gr.kanaal.c); gr.kanaal = null; } teken(); }, '‹ Groepen'),
      knop('knop stil', () => groepMenu(g), '⋯ Opties')),
    el('h3', 'naam', grNaam(g)), el('small', 'mut', `${SOORTGR[g.soort]} · ${(gr.leden[g.id] || []).map(x => gr.namen[x.user_id] || '…').join(', ')}`), lijst, form)];
}
function berichtMenu(b, g) {
  const eigen = b.user_id === gr.ik, kop = el('h3', '', eigen ? 'Jouw bericht' : (gr.namen[b.user_id] || 'Bericht')); kop.id = 'vtitel';
  const sluit = () => $('venster').close();
  venster(el('div', '', kop, el('p', 'tekst', b.tekst), el('div', 'knoppen',
    eigen && knop('knop stil rood', () => doe(async () => { const { error } = await db.from('berichten').update({ verwijderd: true }).eq('id', b.id); if (error) throw error; sluit(); await laadBerichten(g.id); }), 'Verwijderen'),
    !eigen && knop('knop stil', () => { sluit(); melden('bericht', String(b.id)); }, 'Melden'),
    !eigen && knop('knop stil rood', () => { sluit(); blokkeer(b.user_id); }, 'Blokkeer ' + (gr.namen[b.user_id] || 'deze persoon')),
    knop('knop stil', sluit, 'Sluiten'))));
}
function melden(soort, doel) {
  const r = el('textarea'); Object.assign(r, { rows: 3, maxLength: 500, required: true, placeholder: 'Wat is er mis?' });
  const kop = el('h3', '', 'Melden aan de beheerder'); kop.id = 'vtitel';
  const form = el('form', '', kop, el('label', '', 'Reden', r), el('div', 'knoppen', el('button', 'knop', 'Melden'), knop('knop stil', () => $('venster').close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => { const { error } = await db.rpc('rapporteer', { p_soort: soort, p_doel: doel, p_reden: r.value }); if (error) throw error; $('venster').close(); toast('Gemeld. De beheerder bekijkt het.'); }); };
  venster(form);
}
function blokkeer(u) {
  if (!confirm((gr.namen[u] || 'Deze persoon') + ' blokkeren? Jullie zien elkaars berichten niet meer.')) return;
  doe(async () => { const { error } = await db.from('blokkades').upsert({ user_id: gr.ik, geblokkeerd: u }); if (error) throw error; toast('Geblokkeerd'); if (gr.open) await laadBerichten(gr.open); });
}
function groepMenu(g) {
  const mij = grMij(g), eigenaar = g.eigenaar === gr.ik, kop = el('h3', '', grNaam(g)); kop.id = 'vtitel';
  const sluit = () => $('venster').close(), ledenRij = (gr.leden[g.id] || []).filter(x => x.user_id !== gr.ik).map(x => el('div', 'rij', el('span', 'naam', gr.namen[x.user_id] || 'Onbekend'),
    el('span', 'knoppen', knop('knop stil', () => { sluit(); blokkeer(x.user_id); }, 'Blokkeer'), eigenaar && knop('knop stil rood', () => { if (confirm('Uit de groep verwijderen?')) doe(async () => { const { error } = await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', x.user_id); if (error) throw error; sluit(); await laadGroepen(); }); }, 'Verwijder'))));
  venster(el('div', '', kop, el('p', 'mut', 'Code: ', el('b', '', g.code)), el('div', 'knoppen', knop('knop', () => kopieer(g.code, 'Code gekopieerd'), 'Kopieer code'),
      knop('knop stil', () => doe(async () => { const { error } = await db.from('groep_leden').update({ stil: !mij.stil }).eq('groep_id', g.id).eq('user_id', gr.ik); if (error) throw error; sluit(); await laadGroepen(); toast(mij.stil ? 'Meldingen weer aan' : 'Meldingen uit voor deze groep'); }), mij?.stil ? 'Meldingen aanzetten' : 'Meldingen uitzetten')),
    ledenRij.length ? el('div', 'kaart', el('h3', '', 'Leden'), ...ledenRij) : null,
    el('div', 'knoppen', knop('knop stil', () => { sluit(); melden('groep', g.id); }, 'Groep melden'),
      knop('knop stil rood', () => { if (confirm(eigenaar ? 'Deze groep voor iedereen verwijderen?' : 'Deze groep verlaten?')) doe(async () => { const r = eigenaar ? await db.from('groepen').delete().eq('id', g.id) : await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', gr.ik); if (r.error) throw r.error; sluit(); gr.open = null; await laadGroepen(); }); }, eigenaar ? 'Groep verwijderen' : 'Verlaten'),
      knop('knop stil', sluit, 'Sluiten'))));
}
