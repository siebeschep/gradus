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
const kopieer = async (t, ok, k) => { try { await navigator.clipboard.writeText(t); k ? knopZegt(k, 'Gekopieerd') : toast(ok); } catch { toast('Kopieer zelf: ' + t); } };

function groepenScherm() {
  if (BEKIJK) return [leeg('Groepen zijn privé en worden hier niet getoond.')];
  if (!gr.geladen) { laadGroepen().then(() => teken(), e => { gr.geladen = true; meldFout('Groepen laden mislukt: ' + e.message); teken(); }); return [leeg('Laden…')]; }
  const g = gr.lijst.find(x => x.id === gr.open);
  if (g) return chatScherm(g);
  gr.open = null;
  const rij = g => knop('item', () => { gr.open = g.id; gr.berichten = []; teken(); }, el('span', 'groei', el('b', '', grNaam(g)), el('small', 'mut', `${SOORTGR[g.soort]} · ${(gr.leden[g.id] || []).length} ${(gr.leden[g.id] || []).length === 1 ? 'lid' : 'leden'}`)), el('span', 'mut', ikoon('M9 5l7 7-7 7')));
  return [
    el('div', 'knoppen', knop('knop', () => nieuweGroep(), '+ Nieuwe groep'), knop('knop stil', () => toetreden(), 'Toetreden met code')),
    gr.lijst.length ? el('div', 'kaart lijst', ...gr.lijst.map(rij)) : kaart(null, leeg('Nog geen groepen. Maak er een, of vul een code in van een klasgenoot.'))];
}
function nieuweGroep() {
  let soort = 'groep';
  const naam = el('input'); Object.assign(naam, { maxLength: 60, placeholder: 'bv. 5BTCSW1 of Groepswerk fysica', required: true });
  const keuze = el('div', 'keuzes', ...Object.entries({ klas: ['Klas', 'Voor je hele klas.'], groep: ['Groepje', 'Voor groepswerk of een studiegroep.'], prive: ['Privéchat', 'Eén persoon die je uitnodigt.'] }).map(([k, [t, u]]) => {
    const b = knop('keus', () => { soort = k; keuze.querySelectorAll('.keus').forEach(x => x.setAttribute('aria-pressed', x === b)); label.hidden = k === 'prive'; naam.required = k !== 'prive'; }, el('b', '', t), el('small', 'mut', u)); b.setAttribute('aria-pressed', k === soort); return b; }));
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
    el('div', 'knoppen', knop('knop', e => kopieer(code, 'Code gekopieerd', e.currentTarget), 'Kopieer'), knop('knop stil', () => $('venster').close(), 'Sluiten'))));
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

// ---------- bestanden (chat, map van de groep en taken) ----------
const GR_MAX = 25 * 1024 * 1024, GR_VERBODEN = /\.(exe|bat|cmd|com|msi|scr|pif|apk|ipa|app|dmg|jar|js|jse|vbs|vbe|wsf|ps1|sh|bin|dll|lnk|reg|hta|cpl|msc|gadget|deb|rpm|appimage|command)$/i;
const grGrootte = b => b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' kB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
const grIsFoto = f => /^image\/(jpeg|png|webp|gif|avif)$/.test(f.mime || f.type || '');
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
  if (gr.open === id) gr.bst = data;
}
async function grUrl(b, download) {
  const k = b.pad + (download ? '#d' : ''), nu = Date.now();
  if (grUrls[k] && grUrls[k].tot > nu) return grUrls[k].url;
  const { data, error } = await db.storage.from('groepbestanden').createSignedUrl(b.pad, 3600, download ? { download: b.naam } : undefined);
  if (error) throw new Error(error.message);
  grUrls[k] = { url: data.signedUrl, tot: nu + 3000e3 }; return data.signedUrl;
}
function grOpen(b) {
  doe(async () => { const a = Object.assign(document.createElement('a'), { href: await grUrl(b, !grIsFoto(b)), target: '_blank', rel: 'noopener noreferrer' }); document.body.append(a); a.click(); a.remove(); });
}
function grFoto(b, klein) {
  const i = el('img', 'bfoto' + (klein ? ' klein' : '')); i.alt = b.naam; i.loading = 'lazy';
  grUrl(b).then(u => { i.src = u; }, () => { i.replaceWith(el('span', 'mut', '⚠ ' + b.naam)); });
  const k = knop('bfotoknop', () => grOpen(b), i); k.ariaLabel = 'Open ' + b.naam; return k;
}
function grChip(b) {
  const k = knop('bchip', () => grOpen(b), el('span', 'bicoon', '📄'), el('span', 'groei', el('b', '', b.naam), el('small', 'mut', grGrootte(b.grootte)))); k.title = b.naam; return k;
}
const grBestandWeg = async (g, b, na) => {
  if (!await bevestig(`“${b.naam}” verwijderen?`)) return;
  doe(async () => { const { error } = await db.from('groep_bestanden').delete().eq('id', b.id); if (error) throw error; await laadBestanden(g.id); na?.(); teken(); });
};
function kiesBestanden(klaar) {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
  i.style.display = 'none'; i.onchange = () => { const l = [...i.files]; i.remove(); klaar(l); }; document.body.append(i); i.click();
}
// Een lijst bestanden met knoppen om te openen, te verwijderen of te melden.
function bestandenLijst(g, l, leeg0) {
  if (!l.length) return leeg(leeg0);
  return el('div', 'plan', ...l.map(b => el('div', 'kaart bbestand', el('div', 'groei', grIsFoto(b) ? grFoto(b, true) : grChip(b),
    el('small', 'mut', [gr.namen[b.door] || 'Iemand', new Date(b.aangemaakt).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }), b.bericht_id ? 'in de chat' : b.taak_id ? 'bij een taak' : ''].filter(Boolean).join(' · '))),
    el('div', 'bacties', b.door !== gr.ik && knop('knop stil klein', () => melden('bestand', b.id), 'Melden'),
      kanWeg(g, b) && knop('knop stil klein', () => grBestandWeg(g, b), '✕')))));
}
function bestandenTab(g) {
  if (gr.bstG !== g.id) { gr.bstG = g.id; laadBestanden(g.id).then(() => teken(), e => meldFout('Bestanden laden mislukt: ' + e.message)); return [leeg('Laden…')]; }
  const voeg = knop('knop stil klein', () => kiesBestanden(l => grVoegToe(g, l, {})), '+ Bestand');
  return [el('div', 'rij plankop', el('h4', '', 'Bestanden'), voeg), bestandenLijst(g, gr.bst || [], 'Nog geen bestanden. Foto’s, pdf’s, documenten tot 25 MB.'), ...plannerInhoud(g, true)];
}
async function grVoegToe(g, l, extra) {
  const fouten = l.map(grControle).filter(Boolean); if (fouten.length) meldFout(fouten[0]);
  const goed = l.filter(f => !grControle(f)); if (!goed.length) return;
  doe(async () => { toast('Uploaden…'); await grBewaar(await grUpload(g, goed), extra); await laadBestanden(g.id); toast(goed.length > 1 ? 'Bestanden toegevoegd' : 'Bestand toegevoegd'); teken(); });
}
function taakBestanden(g, t) {
  const kop = el('h3', '', t.titel); kop.id = 'vtitel';
  const toon = () => { const l = (gr.bst || []).filter(b => b.taak_id === t.id); v.replaceChildren(kop, bestandenLijst(g, l, 'Nog geen bestanden bij deze taak.'),
    el('div', 'knoppen', knop('knop', () => kiesBestanden(async f => { await grVoegToe2(g, f, { taak_id: t.id }); toon(); }), '+ Bestand'), knop('knop stil', () => $('venster').close(), 'Sluiten'))); };
  const v = el('div', ''); toon(); venster(v);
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
function chatScherm(g) {
  const lijst = el('div', 'chatlijst'); lijst.setAttribute('role', 'log'); lijst.setAttribute('aria-live', 'polite');
  const vul = () => {
    if (!lijst.isConnected && lijst.dataset.klaar) return;
    const onder = lijst.scrollHeight - lijst.scrollTop - lijst.clientHeight < 80 || !lijst.dataset.klaar;
    const dagTxt = d => { const x = new Date(d), nu = new Date(), k = (p, q) => p.toDateString() === q.toDateString(); return k(x, nu) ? 'Vandaag' : k(x, new Date(+nu - 864e5)) ? 'Gisteren' : x.toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' }); };
    const zicht = gr.berichten.filter(b => !b.verwijderd), uit = [], bekend = gr.gezien && gr.gezien.g === g.id ? gr.gezien.s : null, nu = new Set(zicht.map(b => b.id));
    gr.gezien = { g: g.id, s: nu };
    zicht.forEach((b, i) => {
      const v = zicht[i - 1], n = zicht[i + 1], eigen = b.user_id === gr.ik;
      const nieuweDag = !v || new Date(v.aangemaakt).toDateString() !== new Date(b.aangemaakt).toDateString();
      if (nieuweDag) uit.push(el('div', 'chatdag', el('span', '', dagTxt(b.aangemaakt))));
      const eerst = nieuweDag || v.user_id !== b.user_id, laatst = !n || n.user_id !== b.user_id || new Date(n.aangemaakt).toDateString() !== new Date(b.aangemaakt).toDateString();
      const bijlagen = (gr.bst || []).filter(x => x.bericht_id === b.id), alleenBijlage = b.tekst === '📎' && bijlagen.length;
      const k = el('div', 'bericht' + (bekend && !bekend.has(b.id) ? ' nieuw' : '') + (eigen ? ' eigen' : '') + (eerst ? ' eerst' : '') + (laatst ? ' laatst' : ''),
        !eigen && eerst && el('small', 'wie', gr.namen[b.user_id] || 'Onbekend'),
        alleenBijlage ? null : el('span', 'tekst', b.tekst), ...bijlagen.map(x => grIsFoto(x) ? grFoto(x) : grChip(x)),
        el('small', 'tijd mut', new Date(b.aangemaakt).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })));
      // Tik op een bericht voor opties; links, foto's en bestanden blijven gewoon werken.
      k.tabIndex = 0; k.setAttribute('role', 'button'); k.ariaLabel = (eigen ? 'Jouw bericht' : 'Bericht van ' + (gr.namen[b.user_id] || 'iemand')) + ': opties';
      k.onclick = e => { if (!e.target.closest('a,.bfotoknop,.bchip')) berichtMenu(b, g); };
      k.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === k) { e.preventDefault(); berichtMenu(b, g); } };
      uit.push(k);
    });
    lijst.replaceChildren(...(uit.length ? uit : [leeg('Nog geen berichten. Zeg hallo.')]));
    const eerste = !lijst.dataset.klaar; lijst.dataset.klaar = '1'; if (eerste) lijst.style.scrollBehavior = 'auto'; if (onder) lijst.scrollTop = lijst.scrollHeight; if (eerste) requestAnimationFrame(() => { lijst.style.scrollBehavior = ''; });
  };
  laadBerichten(g.id).then(vul, e => meldFout('Berichten laden mislukt: ' + e.message));
  if (gr.kanaal?.g !== g.id) {
    if (gr.kanaal) db.removeChannel(gr.kanaal.c);
    const c = db.channel('chat-' + g.id).on('postgres_changes', { event: '*', schema: 'public', table: 'berichten', filter: `groep_id=eq.${g.id}` }, () => laadBerichten(g.id).then(vul, () => {})).on('postgres_changes', { event: '*', schema: 'public', table: 'groep_bestanden', filter: `groep_id=eq.${g.id}` }, () => laadBestanden(g.id).then(() => { if ((gr.tab || 'chat') === 'chat') vul(); else teken(); }, () => {})).subscribe();
    gr.kanaal = { g: g.id, c };
  }
  const tekst = el('textarea'); Object.assign(tekst, { rows: 1, maxLength: 2000, placeholder: 'Schrijf een bericht', ariaLabel: 'Bericht' });
  const stuur = el('button', 'stuur', '↑'), wacht = [], wachtLijst = el('div', 'wachtlijst');
  const tekenWacht = () => wachtLijst.replaceChildren(...wacht.map((f, i) => el('span', 'wachtchip', f.name + ' · ' + grGrootte(f.size), knop('wx', () => { wacht.splice(i, 1); tekenWacht(); }, '✕'))));
  const voegWacht = l => { for (const f of l) { const e = grControle(f); if (e) meldFout(e); else if (wacht.length >= 10) meldFout('Maximaal 10 bestanden per bericht.'); else wacht.push(f); } tekenWacht(); };
  const klem = knop('bijlage', () => kiesBestanden(voegWacht), ikoon(PAPERCLIP)); klem.type = 'button'; klem.ariaLabel = 'Bestand of foto toevoegen';
  const form = el('form', 'chatvorm', klem, tekst, stuur);
  tekst.onpaste = e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); voegWacht(f); } };
  lijst.ondragover = e => e.preventDefault(); lijst.ondrop = e => { e.preventDefault(); voegWacht([...e.dataTransfer.files]); };
  tekst.oninput = () => { tekst.style.height = 'auto'; tekst.style.height = Math.min(tekst.scrollHeight, 120) + 'px'; };
  tekst.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async e => {
    e.preventDefault(); const t = tekst.value.trim(); if (!t && !wacht.length) return;
    stuur.ariaLabel = 'Stuur'; stuur.type = 'submit'; stuur.disabled = true; let rijen = [];
    if (wacht.length) { try { toast('Uploaden…'); rijen = await grUpload(g, wacht); } catch (x) { stuur.disabled = false; return meldFout(x.message); } }
    const { data: nieuw, error } = await db.from('berichten').insert({ groep_id: g.id, user_id: gr.ik, tekst: t || '📎' }).select('id').single();
    if (!error && rijen.length) { try { await grBewaar(rijen, { bericht_id: nieuw.id }); } catch (x) { meldFout('Bestand toevoegen mislukt: ' + x.message); } }
    stuur.disabled = false; wacht.length = 0; tekenWacht();
    if (error) return meldFout(/row-level|policy/i.test(error.message) ? 'Dit bericht kan niet verstuurd worden (geblokkeerd of je zit niet meer in de groep).' : 'Niet gelukt: ' + error.message);
    tekst.value = ''; tekst.oninput(); await laadBerichten(g.id); vul(); lijst.scrollTop = lijst.scrollHeight;
  };
  // Op een gsm: de chatlijst vult precies de ruimte tussen de tabs en de invoerbalk, net boven het menu.
  const pasHoogte = () => {
    if (!lijst.isConnected) return window.removeEventListener('resize', pasHoogte);
    const nav = $('menu'), onderRand = innerWidth > 820 ? innerHeight - 22 : nav ? nav.getBoundingClientRect().top - 8 : innerHeight - 90;
    const extra = form.offsetHeight + 8 + (wachtLijst.isConnected ? wachtLijst.offsetHeight : 0);
    lijst.style.setProperty('--chath', Math.max(160, Math.floor(onderRand - lijst.getBoundingClientRect().top - extra - 8)) + 'px');
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(pasHoogte); ro.observe(form); ro.observe(wachtLijst); ro.observe(document.body); }
  window.addEventListener('resize', pasHoogte); requestAnimationFrame(() => requestAnimationFrame(pasHoogte)); setTimeout(pasHoogte, 400);
  const naarLijst = () => { gr.open = null; gr.tab = 'chat'; gr.bstG = null; gr.bst = []; if (gr.kanaal) { db.removeChannel(gr.kanaal.c); gr.kanaal = null; } teken(); };
  const terugKnop0 = knop('chatterug', naarLijst, ikoon(CHEVRON)); terugKnop0.ariaLabel = 'Terug naar groepen';
  const opties = knop('chatopties', () => groepMenu(g), '⋯'); opties.ariaLabel = 'Opties van de groep';
  const tab = gr.tab || 'chat';
  return [el('article', 'kaart chat' + (tab === 'chat' ? ' chatvol' : ''),
    el('div', 'chatkop', terugKnop0, el('div', 'groei', el('h3', 'naam', grNaam(g)), el('small', 'mut', `${SOORTGR[g.soort]} · ${(gr.leden[g.id] || []).map(x => gr.namen[x.user_id] || '…').join(', ')}`)), opties),
    el('div', 'seg chattabs', ...[['chat', 'Chat'], ['plan', 'Organiseren'], ['bestanden', 'Bestanden']].map(([k, t]) => { const b = knop('', () => { gr.tab = k; teken(); }, t); b.setAttribute('aria-pressed', tab === k); return b; })),
    ...(tab === 'plan' ? plannerInhoud(g) : (tab === 'bestanden' ? bestandenTab(g) : [lijst, wachtLijst, form])))];
}
function berichtMenu(b, g) {
  const eigen = b.user_id === gr.ik, kop = el('h3', '', eigen ? 'Jouw bericht' : (gr.namen[b.user_id] || 'Bericht')); kop.id = 'vtitel';
  const sluit = () => $('venster').close();
  venster(el('div', '', kop, el('p', 'tekst', b.tekst), el('div', 'knoppen',
    eigen && knop('knop stil rood', () => doe(async () => { const { error } = await db.from('berichten').update({ verwijderd: true }).eq('id', b.id); if (error) throw error; await db.from('groep_bestanden').delete().eq('bericht_id', b.id); sluit(); await laadBerichten(g.id); }), 'Verwijderen'),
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
async function blokkeer(u) {
  if (!await bevestig((gr.namen[u] || 'Deze persoon') + ' blokkeren? Jullie zien elkaars berichten niet meer.')) return;
  doe(async () => { const { error } = await db.from('blokkades').upsert({ user_id: gr.ik, geblokkeerd: u }); if (error) throw error; toast('Geblokkeerd'); if (gr.open) await laadBerichten(gr.open); });
}
function groepMenu(g) {
  const mij = grMij(g), eigenaar = g.eigenaar === gr.ik, kop = el('h3', '', grNaam(g)); kop.id = 'vtitel';
  const sluit = () => $('venster').close(), ledenRij = (gr.leden[g.id] || []).filter(x => x.user_id !== gr.ik).map(x => el('div', 'rij', el('span', 'naam', gr.namen[x.user_id] || 'Onbekend'),
    el('span', 'knoppen', knop('knop stil', () => { sluit(); blokkeer(x.user_id); }, 'Blokkeer'), eigenaar && knop('knop stil rood', async () => { if (await bevestig('Uit de groep verwijderen?')) doe(async () => { const { error } = await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', x.user_id); if (error) throw error; sluit(); await laadGroepen(); }); }, 'Verwijder'))));
  venster(el('div', '', kop, el('p', 'mut', 'Code: ', el('b', '', g.code)), el('div', 'knoppen', knop('knop', e => kopieer(g.code, 'Code gekopieerd', e.currentTarget), 'Kopieer code'),
      knop('knop stil', () => doe(async () => { const { error } = await db.from('groep_leden').update({ stil: !mij.stil }).eq('groep_id', g.id).eq('user_id', gr.ik); if (error) throw error; sluit(); await laadGroepen(); toast(mij.stil ? 'Meldingen weer aan' : 'Meldingen uit voor deze groep'); }), mij?.stil ? 'Meldingen aanzetten' : 'Meldingen uitzetten')),
    ledenRij.length ? el('div', 'kaart', el('h3', '', 'Leden'), ...ledenRij) : null,
    el('div', 'knoppen', knop('knop stil', () => { sluit(); melden('groep', g.id); }, 'Groep melden'),
      knop('knop stil rood', async () => { if (await bevestig(eigenaar ? 'Deze groep voor iedereen verwijderen?' : 'Deze groep verlaten?')) doe(async () => { const r = eigenaar ? await db.from('groepen').delete().eq('id', g.id) : await db.from('groep_leden').delete().eq('groep_id', g.id).eq('user_id', gr.ik); if (r.error) throw r.error; sluit(); gr.open = null; await laadGroepen(); }); }, eigenaar ? 'Groep verwijderen' : 'Verlaten'),
      knop('knop stil', sluit, 'Sluiten'))));
}


// ---------- planner: taken, afspraken (stemmen) en links ----------
var grPlan = { g: null, taken: [], voorstellen: [], links: [], klaar: false };
var grAgendaItems = [];
const grDatum = d => d ? new Date(d.length > 10 ? d : d + 'T12:00').toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const grMoment = o => new Date(o).toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const grWie = u => u ? (gr.namen[u] || 'Iemand') : 'Iedereen';

// Groepsdeadlines en gekozen afspraken verschijnen in je eigen agenda.
async function laadGroepAgenda() {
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
  grPlan = { g: id, taken: t.data, voorstellen: v.data, links: l.data, notities: n.data, klaar: true };
}
const grWeg = async (tabel, id) => { if (!await bevestig('Verwijderen?')) return; doe(async () => { const { error } = await db.from(tabel).delete().eq('id', id); if (error) throw error; await laadPlan(gr.open); await laadGroepAgenda(); }); };
const kanWeg = (g, x) => x.door === gr.ik || g.eigenaar === gr.ik;

function plannerInhoud(g, deel) {
  if (grPlan.g !== g.id || !grPlan.klaar) {
    grPlan = { g: g.id, taken: [], voorstellen: [], links: [], notities: [], klaar: false };
    laadPlan(g.id).then(() => teken(), e => { grPlan.klaar = true; meldFout('Planner laden mislukt: ' + e.message); teken(); });
    return [leeg('Laden…')];
  }
  const leden = gr.leden[g.id] || [];
  const taak = t => el('div', 'kaart taak' + (t.klaar ? ' klaar' : ''),
    (() => { const c = el('input'); c.type = 'checkbox'; c.checked = t.klaar; c.ariaLabel = 'Afgewerkt'; if (t.wie && t.wie !== gr.ik) { c.disabled = true; c.title = 'Enkel ' + grWie(t.wie) + ' kan deze taak afvinken'; } c.onchange = () => doe(async () => { const { error } = await db.from('groep_taken').update({ klaar: c.checked }).eq('id', t.id); if (error) throw error; await laadPlan(g.id); await laadGroepAgenda(); }); return c; })(),
    el('div', 'groei', el('b', 'naam', t.titel), el('div', 'mut', [grWie(t.wie), t.deadline && 'tegen ' + grDatum(t.deadline) + (t.uur ? ' om ' + t.uur.slice(0, 5) : '')].filter(Boolean).join(' · '))),
    (() => { const n = (gr.bst || []).filter(b => b.taak_id === t.id).length; return knop('knop stil klein', () => taakBestanden(g, t), ikoon(PAPERCLIP), n ? ' ' + n : ''); })(),
    kanWeg(g, t) && knop('knop stil klein', () => grWeg('groep_taken', t.id), '✕'));
  const voorstel = v => {
    const stemmen = v.stemmen || {}, tel = o => Object.values(stemmen).filter(a => Array.isArray(a) && a.includes(o)).length, mijn = stemmen[gr.ik] || [];
    return el('div', 'kaart', el('div', 'rij', el('b', 'naam', v.titel), kanWeg(g, v) && knop('knop stil klein', () => grWeg('groep_voorstellen', v.id), '✕')),
      v.gekozen ? el('p', '', '✓ Gekozen: ', el('b', '', grMoment(v.gekozen))) : el('div', 'stemmen', ...v.opties.map(o => {
        const b = knop('stem', () => doe(async () => { const nieuw = mijn.includes(o) ? mijn.filter(x => x !== o) : [...mijn, o]; const { error } = await db.rpc('groep_stem', { p_id: v.id, p_opties: nieuw }); if (error) throw error; await laadPlan(g.id); }), el('span', '', grMoment(o)), el('b', '', (mijn.includes(o) ? '✓ ' : '') + tel(o)));
        b.setAttribute('aria-pressed', mijn.includes(o)); return b;
      })),
      !v.gekozen && kanWeg(g, v) && el('div', 'knoppen', ...v.opties.map(o => knop('knop stil klein', () => doe(async () => { const { error } = await db.from('groep_voorstellen').update({ gekozen: o }).eq('id', v.id); if (error) throw error; await laadPlan(g.id); await laadGroepAgenda(); }), 'Kies ' + grMoment(o)))));
  };
  const alles = [
    el('div', 'rij plankop', el('h4', '', 'Taken'), knop('knop stil klein', () => nieuweTaak(g), '+ Taak')),
    grPlan.taken.length ? el('div', 'plan', ...grPlan.taken.map(taak)) : leeg('Nog geen taken. Verdeel het werk met naam en deadline.'),
    el('div', 'rij plankop', el('h4', '', 'Afspraken'), knop('knop stil klein', () => nieuwVoorstel(g), '+ Voorstel')),
    grPlan.voorstellen.length ? el('div', 'plan', ...grPlan.voorstellen.map(voorstel)) : leeg('Stel een moment voor; de groep stemt.'),
    el('div', 'rij plankop', el('h4', '', 'Samenvattingen'), knop('knop stil klein', () => deelNotitie(g), '+ Delen')),
    (grPlan.notities || []).length ? el('div', 'plan', ...grPlan.notities.map(n => knop('item notitie', () => toonGedeeld(g, n), el('span', 'type t-not', '✎'),
      el('span', 'groei', el('b', 'naam', n.titel || 'Zonder titel'), el('small', 'mut', [n.vak, gr.namen[n.door] || 'Iemand', n.modus === 'bewerken' ? 'samen bewerken' : 'enkel lezen'].filter(Boolean).join(' · ')))))) : leeg('Deel een samenvatting uit je notities met de groep.'),
    el('div', 'rij plankop', el('h4', '', 'Links'), knop('knop stil klein', () => nieuweLink(g), '+ Link')),
    grPlan.links.length ? el('div', 'plan', ...grPlan.links.map(l => el('div', 'kaart rij', (() => { const a = el('a', 'naam', l.titel); a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; })(), kanWeg(g, l) && knop('knop stil klein', () => grWeg('groep_links', l.id), '✕')))) : leeg('Deel hier een link naar een document of map.')];
  return deel ? alles.slice(4) : alles.slice(0, 4);
}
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
