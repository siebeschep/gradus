// Groepen en chat: klassen, groepjes en privéchats, enkel via een uitnodigingscode.
var gr = { geladen: false, lijst: [], leden: {}, namen: {}, open: null, berichten: [], kanaal: null, ik: null };

async function laadGroepen() {
  const ik = gebruiker?.id, anders = () => { if (gebruiker?.id !== ik) throw new Error('Ander account'); }; anders(); gr.ik = ik;
  const [g, l, q, w] = await Promise.all([db.from('groepen').select('id,naam,soort,code,eigenaar,school,klas').order('aangemaakt'), db.from('groep_leden').select('groep_id,user_id,rol,stil,ontvangen_tot,gelezen_tot,gelezen_op'), db.from('klas_aanvragen').select('groep_id,user_id,naam,klas,status,aangemaakt,beslist_op'), db.from('groep_geweerd').select('groep_id,user_id,naam,op').order('op')]);
  anders(); if (g.error || l.error) throw new Error((g.error || l.error).message);
  // Een beheerder mag in de databank elke groep lezen. Hier zie je enkel waar je zelf lid van bent.
  const mijn = new Set(l.data.filter(x => x.user_id === ik).map(x => x.groep_id)), leden = l.data.filter(x => mijn.has(x.groep_id));
  gr.lijst = g.data.filter(x => mijn.has(x.id)); gr.geweerd = w.data || []; gr.vragen = q.data || gr.vragen || []; gr.leden = {};
  for (const x of leden) (gr.leden[x.groep_id] ||= []).push(x);
  const ids = [...new Set([ik, ...leden.map(x => x.user_id)])];
  const { data: p } = await db.from('profielen').select('user_id,naam').in('user_id', ids);
  anders(); gr.namen = Object.fromEntries((p || []).map(x => [x.user_id, x.naam]));
  // Je naam voor de anderen: enkel bewaren als hij veranderde.
  const naam = inst.naam?.slice(0, 40); if (naam && gr.namen[ik] !== naam) { await db.from('profielen').upsert({ user_id: ik, naam }); anders(); gr.namen[ik] = naam; }
  gr.geladen = true;
}
const grNaam = g => g.soort === 'prive' ? (gr.leden[g.id] || []).filter(x => x.user_id !== gr.ik).map(x => gr.namen[x.user_id]).filter(Boolean)[0] || 'Privéchat' : g.naam;
const grMij = g => (gr.leden[g.id] || []).find(x => x.user_id === gr.ik);
const kopieer = async (t, ok, k) => { try { await navigator.clipboard.writeText(t); k ? knopZegt(k, 'Gekopieerd') : toast(ok); } catch { toast('Handmatig kopiëren: ' + t); } };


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
  laadSamen(); if (BEKIJK) { grAgendaItems = []; return; }
  const ik = gebruiker?.id || (await db.auth.getUser()).data?.user?.id; if (!ik) return;
  const [g, t, v, l] = await Promise.all([db.from('groepen').select('id,naam'), db.from('groep_taken').select('id,groep_id,titel,wie,deadline,uur,klaar'), db.from('groep_voorstellen').select('id,groep_id,titel,gekozen'), db.from('groep_leden').select('groep_id').eq('user_id', ik)]);
  if (g.error || t.error || v.error || l.error || gebruiker?.id !== ik) return;
  const mijn = new Set(l.data.map(x => x.groep_id));
  neemGroepAgenda({ groepen: g.data.filter(x => mijn.has(x.id)), taken: t.data, voorstellen: v.data }, ik);
}
function neemGroepAgenda({ groepen, taken, voorstellen }, ik) {
  grAgendaItems = []; const naam = Object.fromEntries((groepen || []).map(x => [x.id, x.naam])), mijn = x => x.groep_id in naam;
  const rij = id => ({ soort: 'agenda', id, bron: {}, eigen: null, groep: true });
  for (const x of taken || []) if (mijn(x) && x.deadline && !x.klaar && (!x.wie || x.wie === ik))
    grAgendaItems.push({ soort: 'taak', id: 'groep-' + x.id, groepTaak: x.id, vak: naam[x.groep_id] || 'Groep', naam: x.titel, van: x.deadline + 'T' + (x.uur ? x.uur.slice(0, 5) : '12:00') + ':00', type: 'Groepswerk', afkorting: 'GW', klaar: false, rij: rij('groep-' + x.id) });
  for (const x of voorstellen || []) if (mijn(x) && x.gekozen) { const b = new Date(x.gekozen); if (!isNaN(b)) grAgendaItems.push({ soort: 'andere', id: 'groepafspraak-' + x.id, vak: naam[x.groep_id] || 'Groep', naam: x.titel, van: b.toISOString(), tot: new Date(+b + 3600e3).toISOString(), type: 'Afspraak', rij: rij('groepafspraak-' + x.id) }); }
  legAfvinkOp();
}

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

// ---------- samenvattingen delen (een kopie van je notitie, enkel lezen of samen bewerken) ----------
function grFoto(b, klein) {
  const sl = b.id + (klein ? 'k' : ''), oud = grBeelden.get(sl), film = grIsVideo(b), klaar = oud && (film ? oud.readyState > 0 && !oud.error : oud.complete && oud.naturalWidth); // hetzelfde beeld opnieuw gebruiken: dan flikkert het niet
  const i = klaar ? oud : el(film ? 'video' : 'img', ''); i.alt = b.naam; if (!klaar) { if (film) Object.assign(i, { muted: true, playsInline: true, preload: 'metadata', crossOrigin: 'anonymous', tabIndex: -1 }); else i.loading = 'lazy'; grBeelden.set(sl, i); } i.onload = i.onloadedmetadata = () => { k.classList.remove('laadt_'); if (film) duur(); const v = gr.vak; if (v?.onder && v.lijst.contains(i)) v.lijst.scrollTop = v.lijst.scrollHeight; };
  const k = knop('fotostuk' + (klaar ? '' : ' laadt_') + (klein ? ' klein_' : ''), () => grToonFoto(b, i), i), mis = () => { k.classList.remove('laadt_'); grBeelden.delete(sl); k.replaceChildren(el('span', 'fotomis', b.naam)); }; i.onerror = mis; k.setAttribute('aria-label', `Open ${film ? 'video' : 'foto'} ${b.naam}`);
  const duur = () => { if (!k.querySelector('.filmduur') && isFinite(i.duration)) k.append(el('small', 'filmduur', `${Math.floor(i.duration / 60)}:${String(Math.floor(i.duration % 60)).padStart(2, '0')}`)); }; if (film) { k.classList.add('film_'); k.append(el('span', 'filmspeel', ikoon('M8 5l11 7-11 7z'))); if (klaar) duur(); }
  k.dataset.foto = b.id;
  if (!klaar) grUrl(b).then(u => { i.src = u + (film ? '#t=0.1' : ''); }, mis); return k;
}
