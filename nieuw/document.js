// Een document lezen in de app zelf: pdf, Word, tekst en geluid. Knijpen of dubbeltikken om in te zoomen, naar beneden trekken of ✕ om te sluiten.
// De lezers (map lezer) worden pas geladen als je zo'n bestand opent.
const DOCSOORT = b => {
  const m = b.mime || '', x = (b.naam.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  return m === 'application/pdf' || x === 'pdf' ? 'pdf' : x === 'docx' || /wordprocessingml/.test(m) ? 'word' : /^audio\//.test(m) || ['mp3', 'm4a', 'wav', 'aac'].includes(x) ? 'geluid' : /^text\/(plain|csv|markdown)/.test(m) || ['txt', 'csv', 'md'].includes(x) ? 'tekst' : 'ander';
};
const lezerUrl = p => new URL('lezer/' + p, document.baseURI).href, lezerScripts = {};
const laadScript = p => lezerScripts[p] ||= new Promise((ja, nee) => { const s = document.createElement('script'); s.src = lezerUrl(p); s.onload = ja; s.onerror = () => { delete lezerScripts[p]; s.remove(); nee(new Error('laden')); }; document.head.append(s); });

// f: { naam, titel, sub, soort, tegel, src, acties, extern }
function toonDocument(f) {
  if (document.querySelector('dialog.fotokijk')) return;
  let z = 1, dicht = false, blob = null, hertijd = 0, opruim = () => {}, scherper = () => {};
  const d = el('dialog', 'fotokijk dockijk'), kader = el('div', 'dockader laadt_'), stapel = el('div', 'docstapel'), tel = el('small', 'doctel'), titel = el('b', 'knip', f.titel || f.naam);
  const haal = () => blob ||= f.src().then(u => fetch(u)).then(r => { if (!r.ok) throw new Error('laden'); return r.blob(); }), nu = () => ({ ...f, blob: haal });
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

  function kaart(tekst) {
    kader.classList.remove('laadt_'); zoombaar = false; min.hidden = plus.hidden = true; tel.textContent = '';
    stapel.replaceChildren(el('div', 'dockaart', f.tegel?.() || null, el('b', '', f.naam), el('p', '', tekst), f.extern ? knop('knop', () => f.extern(), muis() ? 'Downloaden' : 'Openen') : null)); stapel.classList.add('midden_');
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
      const nummer = () => { const y = kader.getBoundingClientRect().top + kader.clientHeight * .45; let h = 1; for (const n of bladen) if (n.getBoundingClientRect().top <= y) h = n._nr; else break; tel.textContent = bladen.length > 1 ? `${h} van ${bladen.length}` : ''; };
      kader.addEventListener('scroll', nummer, { passive: true }); nummer();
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
    async tekst() { const t = await (await haal()).text(); stapel.replaceChildren(el('pre', 'docblad doctekst', t.slice(0, 400000))); maat(); magZoomen(); },
    async geluid() { const u = await f.src(), a = el('audio'); a.controls = true; a.src = u; stapel.classList.add('midden_'); stapel.replaceChildren(el('div', 'dockaart', f.tegel?.() || null, el('b', '', f.naam), a)); a.onerror = () => kaart('Dit geluid kan hier niet afspelen.'); a.play().catch(() => {}); },
    async ander() { kaart(muis() ? 'Dit soort bestand kan Gradus nog niet tonen. Je kan het wel downloaden.' : 'Dit soort bestand kan Gradus nog niet tonen. Je kan het wel openen op je toestel.'); },
  };
  const tekenEerst = async (n, teken_, zicht) => { zicht.add(n); await teken_(n); };
  function sluit(snel) {
    if (dicht) return; dicht = true; sluitPop(); clearTimeout(hertijd); const weg = () => { if (!d.isConnected) return; opruim(); d.close(); d.remove(); }; if (snel === true || rustig()) return weg();
    d.style.pointerEvents = 'none'; d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards' }); const nuY = kader.style.transform || 'none'; kader.animate([{ transform: nuY }, { transform: nuY === 'none' ? 'translateY(26px)' : 'translateY(60vh)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' }).onfinish = weg; setTimeout(weg, 500);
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
    if (h.soort === 'trek') { if (e.type === 'touchend' && (h.dy > 110 || h.dy / Math.max(1, performance.now() - h.t) > .6)) return sluit(); kader.style.transition = `transform .3s ${FOTOVEER}`; kader.style.transform = ''; d.style.removeProperty('--dicht'); return; }
    if (h.knijp || (h.ver || 0) > 7 || e.target.closest('button,audio')) return; if (e.cancelable) e.preventDefault(); const nuT = performance.now();
    if (nuT - tik < 320 && Math.hypot(h.x - tx, h.y - ty) < 40) { tik = 0; const [px, py] = plek(h.x, h.y); zoom(z > 1 ? 1 : 2.2, px, py); } else { tik = nuT; tx = h.x; ty = h.y; }
  };
  kader.addEventListener('touchend', los, { passive: false }); kader.addEventListener('touchcancel', los);
  d.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [px, py] = plek(e.clientX, e.clientY); zoom(z * Math.exp(-e.deltaY * .01), px, py); }, { passive: false });
  kader.addEventListener('click', e => { if (muis() && (e.target === kader || e.target === stapel)) sluit(); });
  d.addEventListener('keydown', e => { if (pop) return; const n = { '+': 1.25, '=': 1.25, '-': .8 }[e.key]; if (n) { e.preventDefault(); zoom(z * n); } });
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); });
  addEventListener('resize', function r() { if (!d.isConnected) return removeEventListener('resize', r); maat(); maakScherp(); });

  d.showModal(); kader.focus({ preventScroll: true }); if (!rustig()) { d.classList.add('open_'); kader.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: FOTOVEER }); }
  (TOON[f.soort] || TOON.ander)().then(() => { if (dicht) return; kader.classList.remove('laadt_'); if (!rustig()) stapel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }, e => { if (!dicht) { stapel.style.visibility = ''; kaart(e?.name === 'PasswordException' ? 'Dit bestand is beveiligd met een wachtwoord. Open het op je toestel.' : navigator.onLine === false || /laden|fetch/i.test(e?.message || '') ? 'Dit bestand laadt niet. Controleer je internet.' : 'Dit bestand kan Gradus niet tonen. Je kan het wel zelf openen.'); } });
}
