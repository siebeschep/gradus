// Rooster, taken/toetsen, berichten en cursusbestanden. Draait op Smartschool met jouw eigen aanmelding.
// Zelfstandig (de popup spuit enkel deze functie in het tabblad).
async function leesMeer(volledig, bekendeTeksten = {}, bekendId = '', meld = () => {}, bewaar = () => {}, bekendeBijlagen = {}) {
  const uit = { fouten: [] };
  const doc = html => new DOMParser().parseFromString(html, 'text/html');
  const haal = async (url, opties) => { const r = await ssFetch(url, opties); if (!r.ok) throw new Error(`fout ${r.status}`); return r; };

  // ---- planner ----
  const zoekId = html => {
    const t = html.replace(/\\u([0-9a-fA-F]{4})/g, (_, c) => String.fromCharCode(parseInt(c, 16))).replace(/\\+(["'\/])/g, '$1');
    return /authenticatedUser["']?\s*:\s*\{[\s\S]{0,600}?["']?\bid["']?\s*:\s*["'](\d+_\d+_\d+)["']/.exec(t)?.[1];
  };
  try {
    const id = bekendId || zoekId(document.documentElement.innerHTML) || zoekId(await (await haal('/')).text());
    if (!id) throw new Error('gebruikersnummer niet gevonden');
    const iso = d => {
      const p = n => String(n).padStart(2, '0'), o = -d.getTimezoneOffset();
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${o < 0 ? '-' : '+'}${p(Math.floor(Math.abs(o) / 60))}:${p(Math.abs(o) % 60)}`;
    };
    // Heel het schooljaar (vanaf 1 september), in blokken van vijf weken.
    const nu = new Date();
    const van = new Date(nu.getMonth() >= 8 ? nu.getFullYear() : nu.getFullYear() - 1, 8, 1);
    const tot = new Date(Math.max(new Date(van.getFullYear() + 1, 8, 1), +nu + 180 * 864e5));
    const uniek = new Map();
    for (let begin = new Date(van); begin < tot;) {
      const volgende = new Date(begin); volgende.setDate(volgende.getDate() + 35);
      const eind = new Date(Math.min(volgende, tot) - 1000);
      meld('Rooster ophalen', 0.1 * (begin - van) / (tot - van));
      const deel = await (await haal(`/planner/api/v1/planned-elements/user/${id}?${new URLSearchParams({ from: iso(begin), to: iso(eind) })}`, { headers: { Accept: 'application/json' } })).json();
      for (const e of deel) uniek.set(e.id, e);
      begin = volgende;
    }
    const data = [...uniek.values()];
    uit.vanaf = `${van.getFullYear()}-09-01`;
    uit.planner = data.map(e => ({
      id: e.id,
      soort: e.plannedElementType,
      van: e.period?.dateTimeFrom,
      tot: e.period?.dateTimeTo,
      heleDag: !!e.period?.wholeDay,
      vak: e.courses?.[0]?.name || '',
      naam: e.name || '',
      lokaal: (e.locations || []).map(l => l.title || l.text || l.number).filter(Boolean).join(', '),
      type: e.assignmentType?.name || '',
      afkorting: e.assignmentType?.abbreviation || '',
      pe: e.plannedElementType,
      leerkracht: (e.organisers?.users || []).map(u => u.name?.startingWithFirstName).filter(Boolean).join(', '),
      klaar: e.resolvedStatus === 'resolved'
    }));
  } catch (e) { uit.fouten.push('Planner: ' + e.message); }
  if (uit.planner) await bewaar({ planner: uit.planner, vanaf: uit.vanaf });
  meld('Berichten ophalen', 0.12);

  // ---- berichten ----
  const cdata = v => `<![CDATA[${v}]]>`;
  const vraag = async (actie, params) => {
    const command = `<request><command><subsystem>postboxes</subsystem><action>${actie}</action><params>` +
      Object.entries(params).map(([k, v]) => `<param name="${k}">${cdata(v)}</param>`).join('') + '</params></command></request>';
    const t = (await (await haal('/?module=Messages&file=dispatcher', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams({ command }) })).text()).trim();
    if (!t) return null;
    const x = new DOMParser().parseFromString(t, 'text/xml');
    if (x.querySelector('parsererror')) throw new Error('onleesbaar antwoord');
    if (x.querySelector('status')?.textContent === 'error') throw new Error('Smartschool weigerde de vraag');
    return x;
  };
  const veld = (el, naam) => [...el.children].find(c => c.tagName === naam)?.textContent || '';
  const platteTekst = html => doc(html.replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi, '$&\n')).body.textContent.replace(/\n{3,}/g, '\n\n').trim();
  try {
    const x = await vraag('message list', { boxType: 'inbox', boxID: '0', sortField: 'date', sortKey: 'desc', poll: 'false', poll_ids: '', layout: 'new' });
    uit.berichten = [...(x?.querySelectorAll('messages > message') || [])].slice(0, 50).map(m => ({
      id: veld(m, 'id'), van: veld(m, 'from'), onderwerp: veld(m, 'subject'), datum: veld(m, 'date'),
      ongelezen: ['0', ''].includes(veld(m, 'status').trim()), tekst: bekendeTeksten[veld(m, 'id')] || '',
      bijlageAantal: +veld(m, 'attachment') || 0, bijlagen: bekendeBijlagen[veld(m, 'id')] || []
    }));
    // Enkel reeds gelezen berichten openen, zodat ongelezen berichten ongelezen blijven.
    const teOpenen = uit.berichten.filter(b => !b.ongelezen && !b.tekst);
    for (const [i, b] of teOpenen.entries()) {
      meld('Berichten ophalen', 0.12 + 0.18 * i / teOpenen.length);
      const d = await vraag('show message', { msgID: b.id, boxType: 'inbox', limitList: 'true' });
      const m = d?.querySelector('data > message');
      if (m) b.tekst = platteTekst(veld(m, 'body'));
    }
    // Bijlagen: enkel naam, grootte en link. Het bestand zelf blijft bij Smartschool. Ook hier enkel bij gelezen berichten.
    for (const b of uit.berichten.filter(b => !b.ongelezen && b.bijlageAantal && !b.bijlagen.length)) {
      try {
        const d = await vraag('attachment list', { msgID: b.id, boxType: 'inbox', limitList: 'true' });
        b.bijlagen = [...(d?.querySelectorAll('attachmentlist > attachment') || [])].filter(a => /^\d+$/.test(veld(a, 'fileID'))).map(a => ({
          naam: veld(a, 'name') || 'Bestand', soort: veld(a, 'mime'), kb: Math.round(parseFloat(veld(a, 'size')) || 0),
          url: `${gradusBasis}/?module=Messages&file=download&fileID=${veld(a, 'fileID')}&target=0`
        }));
      } catch (e) { uit.fouten.push('Bijlagen: ' + e.message); break; }
    }
  } catch (e) { uit.fouten.push('Berichten: ' + e.message); }

  if (uit.berichten) await bewaar({ berichten: uit.berichten });

  // ---- cursussen met alle mappen (enkel bij handmatig ophalen) ----
  if (!volledig) return uit;
  const link = h => { try { const u = new URL(h, gradusBasis); return h && u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; } };
  const kbVan = t => { const m = /([\d.,]+)\s*([KMG]?)i?B/i.exec(t || ''); return m ? Math.ceil(parseFloat(m[1].replace(',', '.')) * ({ '': 1 / 1024, K: 1, M: 1024, G: 1048576 })[m[2].toUpperCase()]) : 0; };
  const leesMap = async (vak, startUrl) => {
    const gezien = new Set();
    let rij_ = [{ url: link(startUrl), pad: [] }];
    // Map per map, tot alles gezien is. 600 is enkel een noodrem.
    while (rij_.length && gezien.size < 600) {
      const nu = rij_.splice(0, 3).filter(m => m.url && !gezien.has(m.url) && gezien.add(m.url));
      await Promise.all(nu.map(async ({ url, pad }) => {
        let pagina;
        try { pagina = doc(await (await haal(url)).text()); }
        // Mislukt een map (ook de hoofdmap), dan niets wissen. 403/404 = het vak heeft geen documenten.
        catch (e) { if (pad.length || !/fout 40[34]/.test(e.message)) vak.onvolledig = true; return; }
        for (const rij of pagina.querySelectorAll('div.smsc_cm_body_row')) {
          const a = [...rij.querySelectorAll('a')].find(a => a.textContent.trim());
          if (!a) continue;
          const naam = a.textContent.replace(/\s+/g, ' ').trim();
          if (!(rij.id || '').toLowerCase().startsWith('docid_')) {
            const h = link(a.getAttribute('href'));
            if (h.includes('/Documents/')) { vak.mappen.push([...pad, naam]); rij_.push({ url: h, pad: [...pad, naam] }); }
            continue;
          }
          const binnen = rij.querySelector('div.smsc_cm_body_row_block_inline a, div.smsc_cm_body_row_block_inline iframe');
          const venster = /window\.open\(["']([^"']+)/.exec(a.getAttribute('onclick') || '')?.[1];
          const download = link(rij.querySelector('a.download-link, a.smsc-download__icon--download, a.smsc-download__icon')?.getAttribute('href'));
          const open = link(binnen?.getAttribute('href') || binnen?.getAttribute('src') || venster || a.getAttribute('href')) || download;
          const info = (rij.querySelector('div.smsc_cm_body_row_block_mime')?.textContent || '').split(' - ').map(t => t.trim());
          if (open) vak.bestanden.push({ naam, pad, url: open, download: download !== open ? download : '', soort: info.length > 2 ? info[0] : '', kb: info.length > 2 ? kbVan(info[1]) : 0, datum: info.length > 2 ? info.at(-1) : '' });
        }
      }));
    }
    if (rij_.length) vak.onvolledig = true;
  };
  try {
    meld('Vakken ophalen', 0.3);
    const lijst = (await (await haal('/Topnav/getCourseConfig', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json()).own || [];
    const vakken = lijst.map(c => ({ id: `${c.platformId}_${c.id}`, naam: c.name, leerkracht: c.teacher || '', url: link(c.url), mappen: [], bestanden: [] }));
    let volgende = 0, klaar = 0;
    const werker = async () => {
      while (volgende < lijst.length) {
        const i = volgende++, c = lijst[i];
        await leesMap(vakken[i], `/Documents/Index/Index/courseID/${c.id}/ssID/${c.platformId}`);
        klaar++;
        meld(`Vakken ophalen (${klaar}/${lijst.length})`, 0.3 + 0.7 * klaar / lijst.length);
      }
    };
    await Promise.all([werker(), werker(), werker()]);
    uit.vakken = vakken;
  } catch (e) { uit.fouten.push('Cursussen: ' + e.message); }
  return uit;
}
