// Groepen en chat: klassen, groepjes en privéchats, enkel via een uitnodigingscode.
var gr = { geladen: false, lijst: [], leden: {}, namen: {}, open: null, berichten: [], kanaal: null, ik: null };

async function laadGroepen() {
  const { data: u } = await db.auth.getUser(); gr.ik = u.user?.id;
  if (inst.naam) await db.from('profielen').upsert({ user_id: gr.ik, naam: inst.naam.slice(0, 40) });
  const [g, l] = await Promise.all([db.from('groepen').select('id,naam,soort,code,eigenaar').order('aangemaakt'), db.from('groep_leden').select('groep_id,user_id,rol,stil,ontvangen_tot,gelezen_tot,gelezen_op')]);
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
const kopieer = async (t, ok, k) => { try { await navigator.clipboard.writeText(t); k ? knopZegt(k, 'Gekopieerd') : toast(ok); } catch { toast('Kopieer zelf: ' + t); } };


// ---------- bestanden (chat, map van de groep en taken) ----------
const GR_MAX = 25 * 1024 * 1024, GR_VERBODEN = /\.(exe|bat|cmd|com|msi|scr|pif|apk|ipa|app|dmg|jar|js|jse|vbs|vbe|wsf|ps1|sh|bin|dll|lnk|reg|hta|cpl|msc|gadget|deb|rpm|appimage|command)$/i;
const grGrootte = b => b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' kB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
const grIsFoto = f => /^image\/(jpeg|png|webp|gif|avif)$/.test(f.mime || f.type || '');
const grIsVideo = f => /^video\/(mp4|quicktime|webm|x-m4v|ogg)$/.test(f.mime || f.type || '') || !(f.mime || f.type) && /\.(mp4|mov|m4v|webm)$/i.test(f.naam || ''), grIsBeeld = f => grIsFoto(f) || grIsVideo(f);
var grUrls = {};
// Grote foto's worden verkleind, zodat ze snel laden en weinig plaats innemen.
async function grVerklein(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.5 * 1048576) return f;
  try {
    const bm = await createImageBitmap(f), s = Math.min(1, 2400 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch { return f; }
}
function grControle(f) {
  if (GR_VERBODEN.test(f.name)) return `“${f.name}” kan niet: programma’s zijn niet toegestaan.`;
  if (f.size > GR_MAX) return `“${f.name}” is te groot (max. 25 MB).`;
  if (!f.size) return `“${f.name}” is leeg.`;
  return null;
}
// Uploadt de bestanden naar de opslag. De rijen komen pas erna, zodat een mislukte upload nooit een leeg bestand toont.
async function grUpload(g, bestanden) {
  const klaar = [];
  for (const orig of bestanden) {
    const f = await grVerklein(orig), pad = `${g.id}/${crypto.randomUUID()}`;
    const { error } = await db.storage.from('groepbestanden').upload(pad, f, { contentType: f.type || 'application/octet-stream', upsert: false });
    if (error) throw new Error(`“${orig.name}” uploaden mislukt: ${error.message}`);
    klaar.push({ groep_id: g.id, door: gr.ik, naam: f.name.slice(0, 200), pad, grootte: f.size, mime: (f.type || '').slice(0, 150) || null });
  }
  return klaar;
}
async function grBewaar(rijen, extra = {}) {
  if (!rijen.length) return;
  const { error } = await db.from('groep_bestanden').insert(rijen.map(r => ({ ...r, ...extra })));
  if (error) throw new Error(error.message);
}
async function laadBestanden(id) {
  const { data, error } = await db.from('groep_bestanden').select('id,groep_id,door,naam,pad,grootte,mime,bericht_id,taak_id,aangemaakt').eq('groep_id', id).order('aangemaakt', { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  (gr.bstBewaard ||= {})[id] = data; if (gr.open === id) { gr.bst = data; gr.bstG = id; }
}
async function grUrl(b, download) {
  const k = b.pad + (download ? '#d' : ''), nu = Date.now();
  if (grUrls[k] && grUrls[k].tot > nu) return grUrls[k].url;
  const { data, error } = await db.storage.from('groepbestanden').createSignedUrl(b.pad, 3600, download ? { download: b.naam } : undefined);
  if (error) throw new Error(error.message);
  grUrls[k] = { url: data.signedUrl, tot: nu + 3000e3 }; return data.signedUrl;
}
const grVan = x => `${x.door === gr.ik ? 'Jij' : gr.namen[x.door] || 'Iemand'}`, grOm = x => `${chatDag(x.aangemaakt)} om ${uurVan(x.aangemaakt)}`, grKijkActies = (g, x) => [x.door !== gr.ik && ['Melden', () => melden('bestand', x.id)], kanWeg(g, x) && ['Verwijderen', () => grBestandWeg(g, x), true]].filter(Boolean);
// Alle foto's en video's van de groep op volgorde, zodat je kan doorvegen.
function grToonFoto(b, klein) {
  const g = gr.lijst.find(x => x.id === b.groep_id) || {}, l = (gr.bst || []).filter(grIsBeeld).sort((p, q) => new Date(p.aangemaakt) - new Date(q.aangemaakt));
  toonFoto((l.some(x => x.id === b.id) ? l : [b]).map(x => ({ id: x.id, naam: x.naam, video: grIsVideo(x), titel: grVan(x), sub: grOm(x), src: () => grUrl(x), acties: () => grKijkActies(g, x) })), b.id, klein);
}
function grOpen(b) {
  if (grIsBeeld(b)) return grToonFoto(b, document.querySelector(`[data-foto="${CSS.escape(String(b.id))}"] :is(img,video)`));
  const g = gr.lijst.find(x => x.id === b.groep_id) || {};
  toonDocument({ naam: b.naam, sub: `${grVan(b)}, ${grOm(b).toLowerCase()}`, soort: DOCSOORT(b), tegel: () => gbTegel(b), src: () => grUrl(b), acties: () => grKijkActies(g, b), extern: () => grExtern(b) });
}
function grExtern(b) {
  doe(async () => { const a = Object.assign(document.createElement('a'), { href: await grUrl(b, !grIsFoto(b)), target: '_blank', rel: 'noopener noreferrer' }); document.body.append(a); a.click(); a.remove(); });
}
const grBestandWeg = async (g, b, na) => {
  if (!await bevestig(`“${b.naam}” verwijderen?`)) return;
  doe(async () => { const { error } = await db.from('groep_bestanden').delete().eq('id', b.id); if (error) throw error; await laadBestanden(g.id); na?.(); teken(); });
};
function kiesBestanden(klaar) {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
  i.style.display = 'none'; i.onchange = () => { const l = [...i.files]; i.remove(); klaar(l); }; document.body.append(i); i.click();
}
async function grVoegToe(g, l, extra) {
  const fouten = l.map(grControle).filter(Boolean); if (fouten.length) meldFout(fouten[0]);
  const goed = l.filter(f => !grControle(f)); if (!goed.length) return;
  doe(async () => { toast('Uploaden…'); await grBewaar(await grUpload(g, goed), extra); await laadBestanden(g.id); toast(goed.length > 1 ? 'Bestanden toegevoegd' : 'Bestand toegevoegd'); teken(); });
}
async function grVoegToe2(g, l, extra) {
  const goed = l.filter(f => { const e = grControle(f); if (e) meldFout(e); return !e; }); if (!goed.length) return;
  try { toast('Uploaden…'); await grBewaar(await grUpload(g, goed), extra); await laadBestanden(g.id); } catch (e) { meldFout(e.message); }
}

// ---------- chat ----------
async function laadBerichten(id) {
  const { data, error } = await db.from('berichten').select('id,user_id,tekst,aangemaakt,verwijderd').eq('groep_id', id).order('id', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  if (gr.open !== id) return;
  gr.berichten = data.reverse();
  await laadBestanden(id).catch(() => {});
  const onbekend = [...new Set(gr.berichten.map(b => b.user_id))].filter(u => !gr.namen[u]);
  if (onbekend.length) { const { data: p } = await db.from('profielen').select('user_id,naam').in('user_id', onbekend); for (const x of p || []) gr.namen[x.user_id] = x.naam; }
}
function melden(soort, doel) {
  const r = el('textarea'); Object.assign(r, { rows: 3, maxLength: 500, required: true, placeholder: 'Wat is er mis?' });
  const kop = el('h3', '', 'Melden aan de beheerder'); kop.id = 'vtitel';
  const form = el('form', '', kop, el('label', '', 'Reden', r), el('div', 'knoppen', el('button', 'knop', 'Melden'), knop('knop stil', () => $('venster').close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => { const { error } = await db.rpc('rapporteer', { p_soort: soort, p_doel: doel, p_reden: r.value }); if (error) throw error; $('venster').close(); toast('Gemeld. De beheerder bekijkt het.'); }); };
  venster(form);
}
async function blokkeer(u) {
  if (!await bevestig((gr.namen[u] || 'Deze persoon') + ' blokkeren? Jullie zien elkaars berichten niet meer.')) return;
  doe(async () => { const { error } = await db.from('blokkades').upsert({ user_id: gr.ik, geblokkeerd: u }); if (error) throw error; toast('Geblokkeerd'); if (gr.open) await laadBerichten(gr.open); });
}


// ---------- planner: taken, afspraken (stemmen) en links ----------
const grPlannen = {}, grBeelden = new Map(); // wat al geladen is, staat er meteen weer
var grPlan = { g: null, taken: [], voorstellen: [], links: [], klaar: false };
var grAgendaItems = [];
const grDatum = d => d ? new Date(d.length > 10 ? d : d + 'T12:00').toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const grMoment = o => new Date(o).toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const grWie = u => u ? (gr.namen[u] || 'Iemand') : 'Iedereen';

// Groepsdeadlines en gekozen afspraken verschijnen in je eigen agenda.
async function laadGroepAgenda() {
  laadSamen();
  grAgendaItems = [];
  if (BEKIJK) return;
  const ik = gebruiker?.id || (await db.auth.getUser()).data?.user?.id; if (!ik) return;
  const [g, t, v] = await Promise.all([db.from('groepen').select('id,naam'), db.from('groep_taken').select('id,groep_id,titel,wie,deadline,uur,klaar'), db.from('groep_voorstellen').select('id,groep_id,titel,gekozen')]);
  if (g.error || t.error || v.error) return;
  const naam = Object.fromEntries((g.data || []).map(x => [x.id, x.naam]));
  const rij = id => ({ soort: 'agenda', id, bron: {}, eigen: null, groep: true });
  for (const x of t.data || []) if (x.deadline && !x.klaar && (!x.wie || x.wie === ik))
    grAgendaItems.push({ soort: 'taak', id: 'groep-' + x.id, groepTaak: x.id, vak: naam[x.groep_id] || 'Groep', naam: x.titel, van: x.deadline + 'T' + (x.uur ? x.uur.slice(0, 5) : '12:00') + ':00', type: 'Groepswerk', afkorting: 'GW', klaar: false, rij: rij('groep-' + x.id) });
  for (const x of v.data || []) if (x.gekozen) { const b = new Date(x.gekozen); if (!isNaN(b)) grAgendaItems.push({ soort: 'andere', id: 'groepafspraak-' + x.id, vak: naam[x.groep_id] || 'Groep', naam: x.titel, van: b.toISOString(), tot: new Date(+b + 3600e3).toISOString(), type: 'Afspraak', rij: rij('groepafspraak-' + x.id) }); }
}
const grKlaar = t => doe(async () => { const { error } = await db.from('groep_taken').update({ klaar: true }).eq('id', t.groepTaak); if (error) throw error; await laadGroepAgenda(); if (grPlan.g) grPlan.klaar = false; });

async function laadPlan(id) {
  await laadBestanden(id).catch(() => {});
  const [t, v, l, n] = await Promise.all([db.from('groep_taken').select('id,titel,wie,deadline,uur,klaar,door').eq('groep_id', id).order('aangemaakt'),
    db.from('groep_voorstellen').select('id,titel,opties,stemmen,gekozen,door').eq('groep_id', id).order('aangemaakt', { ascending: false }),
    db.from('groep_links').select('id,titel,url,door').eq('groep_id', id).order('aangemaakt', { ascending: false }),
    db.from('gedeelde_notities').select('id,door,vak,titel,tekst,modus,bijgewerkt,bijgewerkt_door').eq('groep_id', id).order('bijgewerkt', { ascending: false })]);
  if (t.error || v.error || l.error || n.error) throw new Error((t.error || v.error || l.error || n.error).message);
  if (gr.open !== id) return;
  grPlan = grPlannen[id] = { g: id, taken: t.data, voorstellen: v.data, links: l.data, notities: n.data, klaar: true, bezig: null };
}
const grWeg = async (tabel, id) => { if (!await bevestig('Verwijderen?')) return; doe(async () => { const { error } = await db.from(tabel).delete().eq('id', id); if (error) throw error; await laadPlan(gr.open); await laadGroepAgenda(); }); };
const kanWeg = (g, x) => x.door === gr.ik || g.eigenaar === gr.ik;

function planVenster(titel, velden, opslaan) {
  const kop = el('h3', '', titel); kop.id = 'vtitel';
  const form = el('form', '', kop, ...velden, el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => $('venster').close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => { await opslaan(); $('venster').close(); await laadPlan(gr.open); await laadGroepAgenda(); }); };
  venster(form);
}
const invoer = (type, extra = {}) => Object.assign(el('input'), { type, ...extra });
function nieuweTaak(g) {
  const t = invoer('text', { required: true, maxLength: 120, placeholder: 'Wat moet er gebeuren?' }), d = invoer('date'), u = invoer('time'), w = el('select', '', Object.assign(el('option', '', 'Iedereen'), { value: '' }), ...(gr.leden[g.id] || []).map(x => Object.assign(el('option', '', gr.namen[x.user_id] || 'Lid'), { value: x.user_id })));
  planVenster('Nieuwe taak', [el('label', '', 'Taak', t), el('label', '', 'Voor wie', w), el('label', '', 'Deadline', d), el('label', '', 'Uur (niet verplicht)', u)],
    async () => { const { error } = await db.from('groep_taken').insert({ groep_id: g.id, titel: t.value.trim(), wie: w.value || null, deadline: d.value || null, uur: d.value && u.value ? u.value : null, door: gr.ik }); if (error) throw error; });
}
function nieuwVoorstel(g) {
  const t = invoer('text', { required: true, maxLength: 120, placeholder: 'Bv. Samen werken aan de presentatie' }), o = [], lijst = el('div', 'momenten');
  const meer = knop('knop stil klein', () => { voeg()?.focus(); }, '+ Moment'); meer.type = 'button';
  const voeg = () => { if (o.length >= 8) return; const i = invoer('datetime-local', { required: o.length === 0, ariaLabel: 'Moment ' + (o.length + 1) }); o.push(i); lijst.append(i); if (o.length >= 8) meer.hidden = true; return i; };
  voeg(); voeg(); voeg();
  planVenster('Afspraak voorstellen', [el('label', '', 'Waarvoor', t), el('label', '', 'Mogelijke momenten', lijst), meer],
    async () => { const opties = [...new Set(o.map(x => x.value).filter(Boolean))]; const { error } = await db.from('groep_voorstellen').insert({ groep_id: g.id, titel: t.value.trim(), opties, door: gr.ik }); if (error) throw error; });
}
function nieuweLink(g) {
  const t = invoer('text', { required: true, maxLength: 120, placeholder: 'Titel' }), u = invoer('url', { required: true, maxLength: 500, placeholder: 'https://…' });
  planVenster('Link delen', [el('label', '', 'Titel', t), el('label', '', 'Link', u)],
    async () => { const { error } = await db.from('groep_links').insert({ groep_id: g.id, titel: t.value.trim(), url: u.value.trim(), door: gr.ik }); if (error) throw error; });
}


// ---------- samenvattingen delen (een kopie van je notitie, enkel lezen of samen bewerken) ----------
function deelNotitie(g) {
  const bron = notities.slice().sort((a, b) => new Date(b.bijgewerkt) - new Date(a.bijgewerkt)), vakNaam = id => (mijnVakken().find(v => v.id === id) || {}).naam || '';
  if (!bron.length) return venster(el('h3', '', 'Geen notities'), el('p', 'mut', 'Schrijf eerst een notitie bij een vak, dan kun je ze hier delen.'), el('div', 'knoppen', knop('knop stil', () => $('venster').close(), 'Sluiten')));
  const k = el('select', '', ...bron.map((n, i) => Object.assign(el('option', '', `${vakNaam(n.vak_id) ? vakNaam(n.vak_id) + ' · ' : ''}${n.titel || 'Zonder titel'}`), { value: i })));
  const m = el('select', '', Object.assign(el('option', '', 'Enkel lezen'), { value: 'lezen' }), Object.assign(el('option', '', 'Samen bewerken'), { value: 'bewerken' }));
  planVenster('Samenvatting delen', [el('p', 'mut', 'De groep krijgt een kopie. Je eigen notitie blijft privé. Foto’s worden niet gedeeld.'), el('label', '', 'Notitie', k), el('label', '', 'De groep kan', m)],
    async () => { const n = bron[Number(k.value)]; const { error } = await db.from('gedeelde_notities').insert({ groep_id: g.id, door: gr.ik, vak: vakNaam(n.vak_id), titel: n.titel || 'Zonder titel', tekst: n.tekst, modus: m.value }); if (error) throw error; });
}
function toonGedeeld(g, n) {
  const kop = el('h3', '', n.titel || 'Zonder titel'); kop.id = 'vtitel';
  const sluit = () => $('venster').close(), mag = n.door === gr.ik || n.modus === 'bewerken';
  venster(kop, el('p', 'mut', `${[n.vak, gr.namen[n.door] || 'Iemand'].filter(Boolean).join(' · ')} · ${n.modus === 'bewerken' ? 'samen bewerken' : 'enkel lezen'} · ${new Date(n.bijgewerkt).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`), toonTekst(n.tekst),
    el('div', 'knoppen', mag && knop('knop', () => bewerkGedeeld(g, n), 'Aanpassen'),
      n.door === gr.ik && knop('knop stil', () => doe(async () => { const { error } = await db.from('gedeelde_notities').update({ modus: n.modus === 'bewerken' ? 'lezen' : 'bewerken' }).eq('id', n.id); if (error) throw error; sluit(); await laadPlan(g.id); }), n.modus === 'bewerken' ? 'Enkel lezen maken' : 'Samen bewerken toestaan'),
      kanWeg(g, n) && knop('knop stil rood', () => { sluit(); grWeg('gedeelde_notities', n.id); }, 'Verwijderen'),
      n.door !== gr.ik && knop('knop stil', () => { sluit(); melden('notitie', n.id); }, 'Melden'),
      knop('knop stil', sluit, 'Sluiten')));
  $('venster').classList.add('ruim');
}
function bewerkGedeeld(g, n) {
  const t = invoer('text', { value: n.titel, maxLength: 200 }), x = el('textarea'); Object.assign(x, { value: n.tekst, rows: 10, maxLength: 20000 });
  planVenster('Gedeelde samenvatting aanpassen', [el('label', '', 'Titel', t), el('label', '', 'Tekst', x)], async () => {
    // Heeft iemand anders ondertussen iets aangepast? Dan niet blindelings overschrijven.
    const { data, error } = await db.from('gedeelde_notities').update({ titel: t.value.trim() || 'Zonder titel', tekst: x.value }).eq('id', n.id).eq('bijgewerkt', n.bijgewerkt).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Iemand anders paste deze samenvatting net aan. Open ze opnieuw en kopieer je wijziging.');
  });
}
function grFoto(b, klein) {
  const sl = b.id + (klein ? 'k' : ''), oud = grBeelden.get(sl), film = grIsVideo(b), klaar = oud && (film ? oud.readyState > 0 && !oud.error : oud.complete && oud.naturalWidth); // hetzelfde beeld opnieuw gebruiken: dan flikkert het niet
  const i = klaar ? oud : el(film ? 'video' : 'img', ''); i.alt = b.naam; if (!klaar) { if (film) Object.assign(i, { muted: true, playsInline: true, preload: 'metadata', crossOrigin: 'anonymous', tabIndex: -1 }); else i.loading = 'lazy'; grBeelden.set(sl, i); } i.onload = i.onloadedmetadata = () => { k.classList.remove('laadt_'); if (film) duur(); const v = gr.vak; if (v?.onder && v.lijst.contains(i)) v.lijst.scrollTop = v.lijst.scrollHeight; };
  const k = knop('fotostuk' + (klaar ? '' : ' laadt_') + (klein ? ' klein_' : ''), () => grToonFoto(b, i), i), mis = () => { k.classList.remove('laadt_'); grBeelden.delete(sl); k.replaceChildren(el('span', 'fotomis', b.naam)); }; i.onerror = mis; k.setAttribute('aria-label', `Open ${film ? 'video' : 'foto'} ${b.naam}`);
  const duur = () => { if (!k.querySelector('.filmduur') && isFinite(i.duration)) k.append(el('small', 'filmduur', `${Math.floor(i.duration / 60)}:${String(Math.floor(i.duration % 60)).padStart(2, '0')}`)); }; if (film) { k.classList.add('film_'); k.append(el('span', 'filmspeel', ikoon('M8 5l11 7-11 7z'))); if (klaar) duur(); }
  k.dataset.foto = b.id;
  if (!klaar) grUrl(b).then(u => { i.src = u + (film ? '#t=0.1' : ''); }, mis); return k;
}
