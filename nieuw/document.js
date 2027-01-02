// Een document lezen in de app zelf: pdf, Word, PowerPoint, Excel, foto, video, geluid, webpagina, tekst en zip. Knijpen of dubbeltikken om in te zoomen, naar beneden trekken of ✕ om te sluiten.
// De lezers (map lezer) worden pas geladen als je zo'n bestand opent.
const DOCSOORT = b => {
  const m = b.mime || '', x = (b.naam.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  return m === 'application/pdf' || x === 'pdf' ? 'pdf' : x === 'docx' || /wordprocessingml/.test(m) ? 'word' : /^audio\//.test(m) || ['mp3', 'm4a', 'wav', 'aac'].includes(x) ? 'geluid' : /^text\/(plain|csv|markdown)/.test(m) || ['txt', 'csv', 'md'].includes(x) ? 'tekst' : 'ander';
};
const lezerUrl = p => new URL('lezer/' + p, document.baseURI).href, lezerScripts = {};
const laadScript = p => lezerScripts[p] ||= new Promise((ja, nee) => { const s = document.createElement('script'); s.src = lezerUrl(p); s.onload = ja; s.onerror = () => { delete lezerScripts[p]; s.remove(); nee(new Error('laden')); }; document.head.append(s); });

// Wat is dit echt? De eerste tekens van een bestand verraden dat beter dan de naam: Smartschool geeft vaak geen extensie mee.
async function docHerken(b, naam) {
  if (!b.size) return 'leeg'; const k = new Uint8Array(await b.slice(0, 1024).arrayBuffer()), t = String.fromCharCode(...k), op = (i, x) => t.startsWith(x, i), ext = (naam.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  if (t.slice(0, 1024).includes('%PDF-')) return 'pdf'; if (op(0, '\xFF\xD8\xFF') || op(0, '\x89PNG') || op(0, 'GIF8') || op(0, 'BM') && k[5] === 0 || op(0, 'RIFF') && op(8, 'WEBP')) return 'beeld';
  if (op(4, 'ftyp')) return /^(hei|hev|mif|msf|avi)/.test(t.slice(8, 11)) ? 'beeld' : /^M4A/.test(t.slice(8, 11)) ? 'geluid' : 'film'; if (op(0, '\x1A\x45\xDF\xA3') || op(0, 'RIFF') && op(8, 'AVI')) return 'film';
  if (op(0, 'ID3') || k[0] === 0xFF && (k[1] & 0xE0) === 0xE0 || op(0, 'OggS') || op(0, 'fLaC') || op(0, 'RIFF') && op(8, 'WAVE')) return 'geluid';
  if (op(0, '\xD0\xCF\x11\xE0')) return 'oud'; if (op(0, '{\\rtf')) return 'rtf';
  if (op(0, 'PK')) {
    await laadScript('jszip.min.js'); const z = await JSZip.loadAsync(b).catch(() => null); if (!z) return 'ander'; const h = n => !!z.file(n);
    return h('word/document.xml') ? 'word' : h('ppt/presentation.xml') ? 'dia' : h('xl/workbook.xml') || h('xl/workbook.bin') ? 'blad' : h('content.xml') && h('mimetype') ? (/spreadsheet/.test(await z.file('mimetype').async('string')) ? 'blad' : 'odf') : h('QuickLook/Preview.pdf') || h('preview.jpg') || h('QuickLook/Thumbnail.jpg') ? 'apple' : 'zip';
  }
  if (/^\s*(\xEF\xBB\xBF)?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg/i.test(t)) return 'beeld'; if (/<!doctype html|<html[\s>]|<body[\s>]/i.test(t) || /^html?$/.test(ext)) return 'web'; if (/^(csv|tsv)$/.test(ext)) return 'csv';
  const raar = k.filter(x => x < 9 || x > 13 && x < 32).length; return raar > k.length * .02 ? 'ander' : 'tekst';
}
// Tekst kan oud (Windows) of nieuw (UTF-8) bewaard zijn.
const docTekst = async (b, set) => { const u = await b.arrayBuffer(); if (set) try { return new TextDecoder(set).decode(u); } catch (_) {} try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (_) { return new TextDecoder('windows-1252').decode(u); } };
const docWerker = vraag => new Promise((ja, nee) => { const w = new Worker(lezerUrl('oud.js')), klok = setTimeout(() => { w.terminate(); nee(new Error('duurt te lang')); }, 60000), klaar = () => { clearTimeout(klok); w.terminate(); }; w.onmessage = e => { klaar(); e.data.fout ? nee(Object.assign(new Error(e.data.fout), { name: e.data.naam })) : ja(e.data); }; w.onerror = () => { klaar(); nee(new Error('lezer')); }; w.postMessage(vraag); });

// f: { naam, titel, sub, soort (leeg = zelf herkennen), tegel, src, acties, extern }
function toonDocument(f) {
  if (document.querySelector('dialog.fotokijk')) return;
  let z = 1, dicht = false, blob = null, hertijd = 0, opruim = () => {}, scherper = () => {};
  const d = el('dialog', 'fotokijk dockijk'), kader = el('div', 'dockader laadt_'), stapel = el('div', 'docstapel'), tel = el('small', 'doctel'), titel = el('b', 'knip', f.titel || f.naam);
  const haal = () => blob ||= f.src(p => { if (!dicht) tel.textContent = p < 1 ? Math.round(p * 100) + ' %' : ''; }).then(u => fetch(u)).then(r => { if (!r.ok) throw new Error('laden'); return r.blob(); }), nu = () => ({ ...f, blob: haal });
  const min = fotoKnop('M6 12h12', 'Uitzoomen', () => zoom(z / 1.25)), plus = fotoKnop('M12 6v12M6 12h12', 'Inzoomen', () => zoom(z * 1.25)), sluitK = fotoKnop('M6 6l12 12M18 6L6 18', 'Sluiten', () => sluit());
  const meerK = fotoKnop('M5.500 12h.1M12 12h.1M18.500 12h.1', 'Meer acties', () => { if (pop?.van === meerK) return sluitPop(); openMenu(meerK.getBoundingClientRect(), f.acties().map(a => [a[0], () => { sluit(true); a[1](); }, a[2]]), meerK); }); meerK.classList.add('fotomeer'); meerK.hidden = !f.acties?.().length;
  min.classList.add('dockzoom'); plus.classList.add('dockzoom'); min.hidden = plus.hidden = true;
  const kop = el('header', 'fotokop', el('div', 'groei', titel, el('span', 'knip', f.sub || '')), tel, min, plus, bewaarKnop(nu), meerK, sluitK);
  kader.tabIndex = 0; kader.setAttribute('aria-label', f.naam); kader.append(stapel); d.append(kader, kop); d.setAttribute('aria-label', f.naam); document.body.append(d);

  const breed = () => Math.min(smal() ? 9999 : 860, kader.clientWidth - (smal() ? 16 : 64)), maat = () => { stapel.style.setProperty('--dw', breed() * z + 'px'); stapel.style.setProperty('--dz', z); };
  // Zoomen rond een punt: het stukje blad onder je vingers blijft onder je vingers.
  function zoom(naar, px = kader.clientWidth / 2, py = kader.clientHeight / 2) {
    naar = Math.max(1, Math.min(5, naar)); if (Math.abs(naar - 1) < .04) naar = 1; if (naar === z || !zoombaar) return;
    const k = kader.getBoundingClientRect(), x = k.left + px, y = k.top + py, blad = [...stapel.children].reduce((a, n) => { const r = n.getBoundingClientRect(), af = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0; return !a || af < a.af ? { n, r, af } : a; }, null);
    z = naar; maat(); maakScherp(); min.disabled = z <= 1; plus.disabled = z >= 5; if (!blad) return;
    const r = blad.n.getBoundingClientRect(); kader.scrollLeft += r.left + (x - blad.r.left) / blad.r.width * r.width - x; kader.scrollTop += r.top + (y - blad.r.top) / blad.r.height * r.height - y;
  }
  const maakScherp = () => { clearTimeout(hertijd); hertijd = setTimeout(() => scherper(), 220); }; let zoombaar = false;
  const magZoomen = () => { zoombaar = true; min.hidden = plus.hidden = false; min.disabled = true; };

  function kaart(tekst, kaal) {
    kader.classList.remove('laadt_'); zoombaar = false; min.hidden = plus.hidden = true; tel.textContent = '';
    stapel.replaceChildren(el('div', 'dockaart', f.tegel?.() || null, el('b', '', f.naam), el('p', '', tekst), f.extern && !kaal ? knop('knop', () => f.extern(), muis() ? 'Downloaden' : 'Openen') : null)); stapel.classList.add('midden_');
  }
  function telBladen(bladen) {
    const nummer = () => { const y = kader.getBoundingClientRect().top + kader.clientHeight * .45; let h = 1; for (const n of bladen) if (n.getBoundingClientRect().top <= y) h = n._nr; else break; tel.textContent = bladen.length > 1 ? `${h} van ${bladen.length}` : ''; };
    kader.addEventListener('scroll', nummer, { passive: true }); nummer();
  }
  function toonTekst(t, uitleg) { if (dicht) return; if (!t.trim()) return kaart('Hier staat geen tekst in die Gradus kan tonen.'); stapel.replaceChildren(...[uitleg && el('p', 'docnoot', uitleg), el('pre', 'docblad doctekst', t.slice(0, 400000))].filter(Boolean)); maat(); magZoomen(); }
  // Een rekenblad: letters boven en cijfers links blijven staan, met onderaan de tabbladen.
  function toonBlad({ bladen, stijlen }) {
    if (dicht) return; const vol = bladen.filter(b => b.rijen.length); if (!vol.length) return kaart('Dit rekenblad is leeg.'); const LET = i => (i > 25 ? LET(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
    const licht = h => { const [r, g, b_] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b_ * 114) / 1000 > 140; };
    const maak = b => {
      const t = el('table', 'rekenblad'), cg = el('colgroup', '', el('col')), weg = new Set(b.verborgen), dekt = new Set(), start = new Map(); cg.firstChild.style.width = 'calc(44px*var(--dz,1))';
      const cijfers = x => Math.max(0, ...b.rijen.map(r => r[x] && r[x][1] ? 18 + 8.4 * String(r[x][0]).length : 0)), breedte = b.kol.map((w, x) => w ? Math.max(w, Math.min(240, Math.ceil(cijfers(x)))) : Math.max(64, Math.min(300, 22 + 8 * Math.max(0, ...b.rijen.slice(0, 200).map(r => r[x] ? Math.max(...String(r[x][0]).split('\n').map(q => q.length)) : 0)))));
      for (const m of b.samen) { start.set(m.s.r + ',' + m.s.c, m); for (let y = m.s.r; y <= Math.min(m.e.r, b.rijen.length - 1); y++) for (let x = m.s.c; x <= m.e.c; x++) if (y !== m.s.r || x !== m.s.c) dekt.add(y + ',' + x); }
      const kop = el('tr', '', el('th', 'hoek')); breedte.forEach((w, x) => { if (weg.has(x)) return; const c = el('col'); c.style.width = `calc(${w}px*var(--dz,1))`; cg.append(c); kop.append(el('th', '', LET(x))); }); const lijf = el('tbody');
      b.rijen.forEach((r, y) => { const tr = el('tr', '', el('th', '', String(y + 1))); r.forEach((c, x) => { if (weg.has(x) || dekt.has(y + ',' + x)) return; const td = el('td'), m = start.get(y + ',' + x); if (m) { td.colSpan = Math.max(1, Math.min(m.e.c, r.length - 1) - m.s.c + 1); td.rowSpan = Math.min(m.e.r, b.rijen.length - 1) - m.s.r + 1; }
        if (c) { td.textContent = c[0]; const s = stijlen[c[2]] || {}; if (c[1]) td.style.textAlign = 'right'; if (/^(left|right|center)$/.test(s.a)) td.style.textAlign = s.a; if (s.b) td.style.fontWeight = '700'; if (s.i) td.style.fontStyle = 'italic'; if (s.v) td.style.background = s.v; const k = s.k || (s.v && !licht(s.v) ? '#ffffff' : ''); if (k && licht(k) !== licht(s.v || '#ffffff')) td.style.color = k; if (s.w || /\n/.test(c[0])) td.className = 'loopt'; else if (c[1] || r[x + 1]) td.className = 'knip_'; } tr.append(td); }); lijf.append(tr); });
      t.append(cg, el('thead', '', kop), lijf); t.style.width = `calc(${44 + breedte.reduce((a, w, x) => a + (weg.has(x) ? 0 : w), 0)}px*var(--dz,1))`; return el('div', 'bladvak', t);
    };
    const tabs = vol.length > 1 ? el('div', 'bladtabs') : null, toon = b => { stapel.replaceChildren(maak(b), ...(b.meer ? [el('p', 'docnoot', 'Dit blad is heel lang. Je ziet het eerste deel.')] : [])); kader.scrollTo(0, 0); tabs?.querySelectorAll('button').forEach(k => k.setAttribute('aria-pressed', k._b === b)); };
    if (tabs) { tabs.append(...vol.map(b => { const k = knop('', () => { toon(b); k.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }); }, b.naam); k._b = b; return k; })); d.append(tabs); d.classList.add('mettabs'); }
    stapel.classList.add('metblad'); maat(); toon(vol[0]); magZoomen();
  }
  const TOON = {
    async pdf() {
      const [lib, b] = await Promise.all([import(lezerUrl('pdf.min.mjs')), haal()]); if (dicht) return;
      lib.GlobalWorkerOptions.workerSrc = lezerUrl('pdf.worker.min.mjs');
      const taak = lib.getDocument({ data: await b.arrayBuffer(), standardFontDataUrl: lezerUrl('letters/'), wasmUrl: lezerUrl('wasm/'), isEvalSupported: false }); opruim = () => taak.destroy();
      const pdf = await taak.promise; if (dicht) return; const eerste = (await pdf.getPage(1)).getViewport({ scale: 1 }), zicht = new Set();
      const bladen = Array.from({ length: pdf.numPages }, (_, i) => { const n = el('div', 'docblad'); n.style.aspectRatio = `${eerste.width}/${eerste.height}`; n._nr = i + 1; n.setAttribute('aria-label', 'Pagina ' + (i + 1)); return n; });
      // Enkel de bladen in de buurt staan getekend: zo blijft een lange cursus vlot en eet hij het geheugen niet op.
      const tekenBlad = async n => {
        if (dicht) return; const wil = Math.round(n.clientWidth * Math.min(3, devicePixelRatio || 1)); if (!wil || n._breed === wil) return; n._breed = wil; n._taak?.cancel();
        const p = await pdf.getPage(n._nr), v1 = p.getViewport({ scale: 1 }); n.style.aspectRatio = `${v1.width}/${v1.height}`;
        const s = Math.min(wil / v1.width, Math.sqrt(12e6 / (v1.width * v1.height))), v = p.getViewport({ scale: s }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
        if (n._breed !== wil || dicht) return; const t = n._taak = p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v });
        try { await t.promise; } catch (_) { return; } if (n._breed !== wil || !zicht.has(n)) return; const oud = n.querySelector('canvas'); n.replaceChildren(c); if (oud) oud.width = 0;
      };
      const kijk = new IntersectionObserver(l => { for (const e of l) { const n = e.target; if (e.isIntersecting) { zicht.add(n); tekenBlad(n); } else { zicht.delete(n); n._taak?.cancel(); n._breed = 0; const c = n.querySelector('canvas'); if (c) { c.width = 0; c.remove(); } } } }, { root: kader, rootMargin: '900px 0px' });
      opruim = () => { kijk.disconnect(); taak.destroy(); }; scherper = () => zicht.forEach(tekenBlad);
      stapel.replaceChildren(...bladen); maat(); await tekenEerst(bladen[0], tekenBlad, zicht); if (dicht) return; bladen.forEach(n => kijk.observe(n)); magZoomen();
      telBladen(bladen);
    },
    async word() {
      const b = await haal(); await laadScript('jszip.min.js'); await laadScript('docx-preview.min.js'); if (dicht) return;
      // In een afgesloten kader: wat in het document staat, kan nooit iets uitvoeren in Gradus.
      const i = el('iframe'); i.setAttribute('sandbox', 'allow-same-origin'); i.title = f.naam; i.tabIndex = -1; const blad = el('div', 'docblad docword', i); stapel.replaceChildren(blad); stapel.style.visibility = 'hidden'; maat();
      i.srcdoc = '<!DOCTYPE html><meta charset="utf-8"><body></body>'; await new Promise(r => { i.onload = r; });
      const doc = i.contentDocument; await docx.renderAsync(b, doc.body, doc.head, { renderAltChunks: false, breakPages: true, useBase64URL: true, experimental: false }); if (dicht) return; const stijl = doc.createElement('style'); stijl.textContent = 'html,body{margin:0;background:#fff;overflow:hidden}.docx-wrapper{background:none!important;padding:0!important;display:block!important}.docx-wrapper>section.docx{box-shadow:none!important;margin:0!important;border-bottom:1px solid #D9DCE3}'; doc.head.append(stijl); // pas nu: de lezer maakt de kop eerst leeg
      await Promise.all([...doc.images].map(m => m.complete ? 0 : new Promise(r => { m.onload = m.onerror = r; })));
      const w = Math.max(300, ...[...doc.querySelectorAll('section.docx')].map(s => s.offsetWidth)); i.style.width = w + 'px'; const h = Math.max(200, doc.querySelector('.docx-wrapper')?.offsetHeight || doc.body.scrollHeight); i.style.height = h + 'px'; blad.style.setProperty('--iw', w); blad.style.aspectRatio = `${w}/${h}`;
      const pas = () => { i.style.transform = `scale(${blad.clientWidth / w})`; }; const o = new ResizeObserver(pas); o.observe(blad); pas(); opruim = () => o.disconnect(); stapel.style.visibility = ''; magZoomen();
    },
    async tekst() { toonTekst(await docTekst(await haal())); },
    async beeld() {
      let b = await haal(); if (!/^image\//.test(b.type) && /^\s*<|^\xEF\xBB\xBF/.test(await b.slice(0, 20).text())) b = new Blob([b], { type: 'image/svg+xml' }); const u = URL.createObjectURL(b), i = el('img'); i.alt = f.naam; i.src = u; opruim = () => URL.revokeObjectURL(u);
      try { await i.decode(); } catch (_) { if (!i.naturalWidth) return kaart('Deze foto kan je browser niet tonen. Op een iPhone of Mac lukt het meestal wel.'); }
      const n = el('div', 'docblad docbeeld', i); n.style.setProperty('--nb', i.naturalWidth || 800); stapel.replaceChildren(n); stapel.classList.add('midden_'); maat(); magZoomen();
    },
    async film() { const b = await haal(), u = URL.createObjectURL(new Blob([b], { type: /^video\//.test(b.type) ? b.type : 'video/mp4' })), v = el('video', 'docfilm'); Object.assign(v, { controls: true, playsInline: true, src: u }); opruim = () => { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(u); }; stapel.classList.add('midden_'); stapel.replaceChildren(v); v.onerror = () => kaart('Deze video kan je browser niet afspelen.'); v.play().catch(() => {}); },
    // Een presentatie: elke dia is een blad. De dia's staan in een afgesloten stuk, zodat hun opmaak en die van Gradus elkaar niet raken.
    async dia() {
      const [lib, b] = await Promise.all([import(lezerUrl('pptx.min.mjs')), haal()]); if (dicht) return; const M = 1024 * 1024, los = el('div'), fouten = new Set();
      const lezer = new lib.PptxViewer(los, { externalMedia: 'block', pdfjs: { moduleUrl: lezerUrl('pdf.min.mjs'), workerUrl: lezerUrl('pdf.worker.min.mjs') } });
      const bron = await lib.parseZipLazyMedia(await b.arrayBuffer(), { maxEntries: 8000, maxEntryUncompressedBytes: 300 * M, maxTotalUncompressedBytes: 900 * M, maxMediaBytes: 700 * M, maxConcurrency: 6 }); if (dicht) return;
      lezer.load(lib.buildPresentation(bron, { lazySlides: true })); const n = lezer.slideCount, w = lezer.slideWidth, h = lezer.slideHeight; if (!n) throw new Error('leeg');
      const open_ = new Map(), doe_ = blad => { if (open_.has(blad) || dicht) return; const vak = el('div'), r = blad.shadowRoot; vak.style.cssText = `width:${w}px;height:${h}px;transform-origin:0 0;position:relative;overflow:hidden;background:#fff;color:#000;font:18px/1.2 Calibri,Carlito,Arial,sans-serif`; r.replaceChildren(vak); open_.set(blad, null); past(blad); try { open_.set(blad, lezer.renderSlideToContainer(blad._nr - 1, vak, 1)); } catch (e) { fouten.add(blad._nr); vak.textContent = 'Deze dia kan niet worden getoond.'; } };
      const past = blad => { const v = blad.shadowRoot.firstElementChild; if (v) v.style.transform = `scale(${blad.clientWidth / w})`; }, weg = blad => { open_.get(blad)?.dispose?.(); open_.delete(blad); blad.shadowRoot.replaceChildren(); };
      const bladen = Array.from({ length: n }, (_, i) => { const x = el('div', 'docblad docdia'); x.style.aspectRatio = `${w}/${h}`; x._nr = i + 1; x.setAttribute('role', 'group'); x.setAttribute('aria-label', 'Dia ' + (i + 1)); x.attachShadow({ mode: 'open' }); return x; });
      const kijk = new IntersectionObserver(l => { for (const e of l) e.isIntersecting ? doe_(e.target) : weg(e.target); }, { root: kader, rootMargin: '900px 0px' }), o = new ResizeObserver(l => l.forEach(e => past(e.target)));
      opruim = () => { kijk.disconnect(); o.disconnect(); bladen.forEach(weg); try { lezer.destroy(); } catch (_) {} };
      stapel.replaceChildren(...bladen); maat(); bladen.forEach(x => o.observe(x)); doe_(bladen[0]); await open_.get(bladen[0])?.ready?.catch(() => {}); if (dicht) return; if (n === 1 && fouten.size) throw new Error('dia'); bladen.forEach(x => kijk.observe(x)); magZoomen(); telBladen(bladen);
    },
    async blad() { toonBlad(await docWerker({ soort: 'blad', buf: await (await haal()).arrayBuffer() })); },
    async csv() { const b = await haal(); let set = 'utf-8'; try { new TextDecoder('utf-8', { fatal: true }).decode(await b.arrayBuffer()); } catch (_) { set = 'windows-1252'; } toonBlad(await docWerker({ soort: 'blad', buf: await b.arrayBuffer(), csv: set })); },
    async oud() { const r = await docWerker({ soort: 'oud', buf: await (await haal()).arrayBuffer() }); r.soort === 'blad' ? toonBlad(r) : r.soort === 'tekst' && r.tekst ? toonTekst(r.tekst, 'Dit is een oud soort bestand. Gradus toont enkel de tekst, zonder opmaak en foto’s.') : TOON.ander(); },
    async rtf() { toonTekst((await docWerker({ soort: 'rtf', buf: await (await haal()).arrayBuffer() })).tekst, 'Gradus toont van dit soort bestand enkel de tekst.'); },
    async odf() { toonTekst((await docWerker({ soort: 'odf', buf: await (await haal()).arrayBuffer() })).tekst, 'Gradus toont van dit soort bestand enkel de tekst.'); },
    // Pages, Keynote en Numbers: Apple bewaart zelf een voorbeeld mee in het bestand.
    async apple() { const z = await JSZip.loadAsync(await haal()), p = z.file('QuickLook/Preview.pdf'), v = p || z.file('preview.jpg') || z.file('QuickLook/Thumbnail.jpg'); blob = Promise.resolve(await v.async('blob')); await TOON[p ? 'pdf' : 'beeld'](); if (!p) toast('Je ziet enkel het voorbeeld van de eerste pagina.'); },
    // Een webpagina: zonder scripts, en ze kan niets versturen of van Gradus lezen.
    async web() {
      const b = await haal(), set = /charset=["']?([\w-]+)/i.exec(await b.slice(0, 2048).text())?.[1]; let t = await docTekst(b, set); const i = el('iframe'); i.setAttribute('sandbox', 'allow-same-origin allow-popups'); i.title = f.naam; i.tabIndex = -1; const blad = el('div', 'docblad docweb', i); stapel.replaceChildren(blad); stapel.style.visibility = 'hidden'; maat();
      i.srcdoc = `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src https: data:;style-src 'unsafe-inline';font-src data:;media-src https:"><meta name="referrer" content="no-referrer"><base target="_blank"><style>html{background:#fff}body{font:16px/1.5 Arial,sans-serif;color:#16181D;margin:0;padding:22px;overflow-wrap:anywhere}img,table,video{max-width:100%;height:auto}</style>` + t.replace(/<!doctype[^>]*>/i, '').replace(/<meta[^>]+http-equiv[^>]*>/gi, '').replace(/<base[^>]*>/gi, '');
      await new Promise(r => { i.onload = r; setTimeout(r, 6000); }); if (dicht) return; const doc = i.contentDocument, pas = () => { const w = breed(); i.style.width = w + 'px'; i.style.height = '10px'; const h = Math.max(160, doc.documentElement.scrollHeight), s = blad.clientWidth / w; i.style.height = h + 'px'; i.style.transform = `scale(${s})`; blad.style.height = h * s + 'px'; };
      const o = new ResizeObserver(() => { const s = blad.clientWidth / parseFloat(i.style.width); i.style.transform = `scale(${s})`; blad.style.height = parseFloat(i.style.height) * s + 'px'; }); pas(); o.observe(blad); const w = () => { if (z === 1) pas(); }; addEventListener('resize', w); opruim = () => { o.disconnect(); removeEventListener('resize', w); }; stapel.style.visibility = ''; magZoomen();
    },
    async zip() {
      const z_ = await JSZip.loadAsync(await haal()), l = Object.values(z_.files).filter(x => !x.dir && !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/.test(x.name)).sort((a, b) => a.name.localeCompare(b.name, 'nl', { numeric: true })); if (!l.length) return kaart('Deze map is leeg.');
      stapel.replaceChildren(el('div', 'docblad doczip', el('b', '', telTekst(l.length, 'bestand', 'bestanden')), ...l.slice(0, 500).map(x => { const naam = x.name.split('/').pop(), pad = x.name.split('/').slice(0, -1).join(', '); return knop('zipstuk', () => { sluit(true); toonDocument({ naam, sub: f.naam, tegel: () => gbTegel({ naam }), src: async () => URL.createObjectURL(await x.async('blob')), acties: () => [['Terug naar de map', () => toonDocument(f)]] }); }, gbTegel({ naam }), el('span', 'groei', el('b', '', naam), pad ? el('span', '', pad) : null), ikoon('M9.500 5l7 7-7 7')); }))); maat();
    },
    async leeg() { kaart('Dit bestand is leeg: er staat enkel een titel.', true); },
    async geluid() { const u = URL.createObjectURL(await haal()), a = el('audio'); opruim = () => URL.revokeObjectURL(u); a.controls = true; a.src = u; stapel.classList.add('midden_'); stapel.replaceChildren(el('div', 'dockaart', f.tegel?.() || null, el('b', '', f.naam), a)); a.onerror = () => kaart('Dit geluid kan hier niet afspelen.'); a.play().catch(() => {}); },
    async ander() { kaart(muis() ? 'Dit soort bestand kan Gradus niet tonen. Downloaden kan wel.' : 'Dit soort bestand kan Gradus niet tonen. Openen op je toestel kan wel.'); },
  };
  const tekenEerst = async (n, teken_, zicht) => { zicht.add(n); await teken_(n); };
  function sluit(snel) {
    if (dicht) return; dicht = true; sluitPop(); clearTimeout(hertijd); const weg = () => { if (!d.isConnected) return; opruim(); d.close(); d.remove(); }; if (snel === true || rustig()) return weg();
    d.style.pointerEvents = 'none'; d.classList.add('sluit_'); balkKleur(); d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SNEL, fill: 'forwards' }); const nuY = kader.style.transform || 'none'; kader.animate([{ transform: nuY }, { transform: nuY === 'none' ? 'translateY(26px)' : 'translateY(60vh)' }], { duration: SNEL, easing: 'ease-in', fill: 'forwards' }).onfinish = weg; setTimeout(weg, 500);
  }

  // Vingers: gewoon scrollen doet het toestel zelf, knijpen en naar beneden trekken doen wij.
  let g = null, tik = 0, tx = 0, ty = 0; const af = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), plek = (x, y) => { const k = kader.getBoundingClientRect(); return [x - k.left, y - k.top]; };
  kader.addEventListener('touchstart', e => { e.stopPropagation(); const t = e.touches; if (t.length === 2) { e.preventDefault(); g = { knijp: af(t), z }; } else if (t.length === 1) g = { x: t[0].clientX, y: t[0].clientY, t: performance.now(), boven: kader.scrollTop <= 0 && z === 1 }; }, { passive: false });
  kader.addEventListener('touchmove', e => {
    const t = e.touches; if (!g) return; if (g.knijp && t.length === 2) { e.preventDefault(); const [px, py] = plek((t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2); return zoom(g.z * af(t) / g.knijp, px, py); }
    if (g.knijp) return; const dx = t[0].clientX - g.x, dy = t[0].clientY - g.y; g.ver = Math.max(g.ver || 0, Math.hypot(dx, dy)); if (!g.soort && g.ver > 7) g.soort = g.boven && dy > Math.abs(dx) ? 'trek' : 'scrol';
    if (g.soort === 'trek' && e.cancelable) { e.preventDefault(); g.dy = Math.max(0, dy); kader.style.transition = 'none'; kader.style.transform = `translateY(${g.dy}px)`; d.style.setProperty('--dicht', Math.min(1, g.dy / 420)); }
  }, { passive: false });
  const los = e => {
    e.stopPropagation(); const h = g; if (!h || e.touches.length) return; g = null;
    if (h.soort === 'trek') { if (e.type === 'touchend' && (h.dy > 110 || h.dy / Math.max(1, performance.now() - h.t) > .6)) return sluit(); kader.style.transition = `transform var(--gewoon) ${FOTOVEER}`; kader.style.transform = ''; d.style.removeProperty('--dicht'); return; }
    if (h.knijp || (h.ver || 0) > 7 || e.target.closest('button,audio')) return; if (e.cancelable) e.preventDefault(); const nuT = performance.now();
    if (nuT - tik < 320 && Math.hypot(h.x - tx, h.y - ty) < 40) { tik = 0; const [px, py] = plek(h.x, h.y); zoom(z > 1 ? 1 : 2.2, px, py); } else { tik = nuT; tx = h.x; ty = h.y; }
  };
  kader.addEventListener('touchend', los, { passive: false }); kader.addEventListener('touchcancel', los);
  d.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [px, py] = plek(e.clientX, e.clientY); zoom(z * Math.exp(-e.deltaY * .01), px, py); }, { passive: false });
  kader.addEventListener('click', e => { if (muis() && (e.target === kader || e.target === stapel)) sluit(); });
  d.addEventListener('keydown', e => { if (pop) return; const n = { '+': 1.25, '=': 1.25, '-': .8 }[e.key]; if (n) { e.preventDefault(); zoom(z * n); } });
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); });
  addEventListener('resize', function r() { if (!d.isConnected) return removeEventListener('resize', r); maat(); maakScherp(); });

  d.showModal(); kader.focus({ preventScroll: true }); if (!rustig()) { d.classList.add('open_'); kader.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: FOTOVEER }); }
  const begin_ = async () => { let s = f.soort; if (!s || s === 'ander' || s === 'tekst') { s = await docHerken(await haal(), f.naam); tel.textContent = ''; if (dicht) return; } await (TOON[s] || TOON.ander)(); };
  const start_ = () => { stapel.classList.remove('midden_'); kader.classList.add('laadt_'); blob = null; begin_().then(() => { if (dicht) return; kader.classList.remove('laadt_'); if (!rustig()) stapel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SNEL }); }, e => { if (!dicht) { stapel.style.visibility = ''; tel.textContent = ''; if (e?.toon) { kader.classList.remove('laadt_'); stapel.classList.add('midden_'); return e.toon({ stapel, opnieuw: () => { if (!dicht) start_(); }, open: () => !dicht }); } kaart(e?.name === 'PasswordException' ? 'Dit bestand is beveiligd met een wachtwoord. Open het op je toestel.' : navigator.onLine === false || /laden|fetch/i.test(e?.message || '') ? 'Dit bestand laadt niet. Controleer je internet.' : 'Dit bestand kan Gradus niet tonen. Je kan het wel zelf openen.'); } }); };
  start_();
}
