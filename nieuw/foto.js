// Een foto groot bekijken in de app zelf: ze groeit uit het kleine beeld. Knijpen of dubbeltikken om in te zoomen,
// vegen naar de volgende, naar beneden trekken of ✕ om te sluiten.
// een foto: { id, naam (van het bestand), titel, sub, src: () => Promise<adres>, acties: () => [[naam, doe, rood]] }
const FOTOVEER = 'cubic-bezier(.22,1,.36,1)';
function toonFoto(lijst, id, klein) {
  if (document.querySelector('dialog.fotokijk')) return;
  let nr = Math.max(0, lijst.findIndex(f => f.id === id)), z = 1, x = 0, y = 0, dicht = false; const blobs = new Map();
  const d = el('dialog', 'fotokijk'), baan = el('div', 'fotobaan'), titel = el('b', 'knip'), sub = el('span', 'knip'), tel = el('small', '');
  const ic = (p, naam, f) => { const k = knop('fotoknop_', f, ikoon(p)); k.setAttribute('aria-label', naam); if (muis()) k.dataset.tip = naam; return k; };
  const sluitK = ic('M6 6l12 12M18 6L6 18', 'Sluiten', () => sluit()), deelK = ic(navigator.canShare && !muis() ? 'M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1' : 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', navigator.canShare && !muis() ? 'Bewaren of delen' : 'Downloaden', () => bewaar());
  const meerK = ic('M5.500 12h.1M12 12h.1M18.500 12h.1', 'Meer acties', () => { if (pop?.van === meerK) return sluitPop(); openMenu(meerK.getBoundingClientRect(), nu().acties().map(a => a && [a[0], () => { sluit(true); a[1](); }, a[2]]), meerK); }); meerK.classList.add('fotomeer');
  const vorige = ic('M15 5l-7 7 7 7', 'Vorige foto', () => naar(nr - 1)), volgende = ic('M9 5l7 7-7 7', 'Volgende foto', () => naar(nr + 1)); vorige.classList.add('fotopijl', 'links_'); volgende.classList.add('fotopijl');
  const kop = el('header', 'fotokop', el('div', 'groei', titel, sub), tel, deelK, meerK, sluitK), nu = () => lijst[nr];
  const vakken = lijst.map(f => { const v = el('div', 'fotovlak'); v.dataset.id = f.id; return v; }); baan.append(...vakken);
  d.append(baan, kop, vorige, volgende); d.setAttribute('aria-label', 'Foto'); document.body.append(d);
  const img = (i = nr) => vakken[i]?.querySelector('img');
  function laad(i) {
    const f = lijst[i], v = vakken[i]; if (!f || v.firstChild) return; const m = el('img'); m.alt = f.naam; m.draggable = false; v.append(m); v.classList.add('laadt_');
    m.onload = () => v.classList.remove('laadt_'); const mis = () => { v.classList.remove('laadt_'); v.replaceChildren(el('p', '', 'Deze foto laadt niet. Controleer je internet.')); }; m.onerror = mis;
    f.src().then(u => { m.src = u; }, mis);
  }
  // Alvast ophalen: delen mag van iOS enkel meteen na je tik.
  const haal = f => { if (!blobs.has(f.id)) blobs.set(f.id, f.src().then(u => fetch(u)).then(r => r.blob()).catch(() => null)); return blobs.get(f.id); };
  async function bewaar() {
    const f = nu(), b = await haal(f); if (!b) return meldFout('De foto ophalen lukt niet. Controleer je internet.');
    if (navigator.canShare && !muis()) { const bestand = new File([b], f.naam, { type: b.type || 'image/jpeg' }); if (navigator.canShare({ files: [bestand] })) return navigator.share({ files: [bestand] }).catch(() => {}); }
    const u = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), { href: u, download: f.naam }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  function toon() {
    const f = nu(); titel.textContent = f.titel || f.naam; sub.textContent = f.sub || ''; tel.textContent = lijst.length > 1 ? `${nr + 1} van ${lijst.length}` : ''; meerK.hidden = !(f.acties?.() || []).filter(Boolean).length;
    vorige.hidden = nr === 0; volgende.hidden = nr === lijst.length - 1; for (const i of [nr, nr - 1, nr + 1]) laad(i); haal(f);
  }
  const plaats = (dx = 0, zacht) => { baan.style.transition = zacht && !rustig() ? `transform .32s ${FOTOVEER}` : 'none'; baan.style.transform = `translateX(calc(${-nr * 100}% + ${-nr * 16}px + ${dx}px))`; };
  // Inzoomen: nooit verder dan de rand van de foto.
  function zet(zacht) {
    const m = img(); if (!m) return; const w = m.offsetWidth * z, h = m.offsetHeight * z, mx = Math.max(0, (w - d.clientWidth) / 2), my = Math.max(0, (h - d.clientHeight) / 2);
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); m.style.transition = zacht && !rustig() ? `transform .3s ${FOTOVEER}` : 'none'; m.style.transform = z === 1 ? '' : `translate(${x}px,${y}px) scale(${z})`; d.classList.toggle('groot_', z > 1);
  }
  const zoom = (naar_, px, py, zacht) => { const oud = z, cx = px - d.clientWidth / 2, cy = py - d.clientHeight / 2; z = Math.max(1, Math.min(6, naar_)); x = cx - (cx - x) * z / oud; y = cy - (cy - y) * z / oud; if (z === 1) x = y = 0; zet(zacht); };
  function naar(n) { n = Math.max(0, Math.min(lijst.length - 1, n)); sluitPop(); if (n !== nr) { const m = img(); z = 1; x = y = 0; if (m) { m.style.transition = 'none'; m.style.transform = ''; } d.classList.remove('groot_'); nr = n; toon(); } plaats(0, true); }

  // Van en naar het kleine beeld, met dezelfde uitsnede.
  function vorm() {
    const m = img(), k = document.querySelector(`[data-foto="${CSS.escape(String(nu().id))}"] img`) || (nu().id === id ? klein : null); if (!m?.naturalWidth || !k?.isConnected) return null;
    const a = k.getBoundingClientRect(), b = m.getBoundingClientRect(); if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return null;
    const s = Math.max(a.width / b.width, a.height / b.height), ix = Math.max(0, (b.width - a.width / s) / 2), iy = Math.max(0, (b.height - a.height / s) / 2);
    return { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${20 / s}px)` };
  }
  const heel = { transform: 'none', clipPath: 'inset(0px 0px round 0px)' };
  function sluit(snel) {
    if (dicht) return; dicht = true; sluitPop(); const weg = () => { d.close(); d.remove(); klein?.closest('button')?.focus({ preventScroll: true }); };
    if (snel || rustig()) return weg(); const m = img(), sleep = m?.style.transform || 'none'; if (m) { m.style.transition = 'none'; m.style.transform = ''; } const v = vorm(); d.classList.add('dicht_');
    const a = m && v ? m.animate([{ transform: sleep, clipPath: heel.clipPath }, v], { duration: 260, easing: FOTOVEER, fill: 'forwards' }) : d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }); a.onfinish = weg; setTimeout(weg, 500);
  }

  // Vingers en muis.
  const vingers = new Map(); let g = null, tik = { t: 0 };
  baan.addEventListener('pointerdown', e => {
    if (e.button || dicht) return; sluitPop(); baan.setPointerCapture?.(e.pointerId); vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const v = [...vingers.values()];
    if (v.length === 2) g = { soort: 'knijp', af: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y), z, mx: (v[0].x + v[1].x) / 2, my: (v[0].y + v[1].y) / 2 };
    else if (v.length === 1) g = { soort: '', x: e.clientX, y: e.clientY, x0: x, y0: y, t: performance.now(), dx: 0, dy: 0, op: e.target.tagName === 'IMG' };
  });
  baan.addEventListener('pointermove', e => {
    if (!vingers.has(e.pointerId) || !g) return; vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const v = [...vingers.values()];
    if (g.soort === 'knijp' && v.length >= 2) { const mx = (v[0].x + v[1].x) / 2, my = (v[0].y + v[1].y) / 2; x += mx - g.mx; y += my - g.my; g.mx = mx; g.my = my; return zoom(g.z * Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) / Math.max(20, g.af), mx, my); }
    if (g.soort === 'knijp') return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.dx = dx; g.dy = dy;
    if (!g.soort) { if (Math.hypot(dx, dy) < 8) return; g.soort = z > 1 ? 'schuif' : Math.abs(dx) > Math.abs(dy) ? 'blader' : 'trek'; }
    if (g.soort === 'schuif') { x = g.x0 + dx; y = g.y0 + dy; zet(); }
    else if (g.soort === 'blader') plaats(dx > 0 && nr === 0 || dx < 0 && nr === lijst.length - 1 ? dx * .3 : dx);
    else { const m = img(), r = Math.min(1, Math.abs(dy) / 420); if (m) { m.style.transition = 'none'; m.style.transform = `translate(${dx * .6}px,${dy}px) scale(${1 - r * .3})`; } d.style.setProperty('--dicht', r); d.classList.add('trekt_'); }
  });
  const los = e => {
    if (!vingers.delete(e.pointerId) || !g) return; const h = g; if (h.soort === 'knijp') { if (vingers.size) return; g = null; if (z < 1.08) { z = 1; x = y = 0; zet(true); } return; }
    g = null; const ms = Math.max(1, performance.now() - h.t), weg = e.type === 'pointercancel';
    if (h.soort === 'blader') return naar(!weg && (Math.abs(h.dx) > d.clientWidth * .28 || Math.abs(h.dx) / ms > .45) ? nr - Math.sign(h.dx) : nr);
    if (h.soort === 'trek') { if (!weg && (Math.abs(h.dy) > 110 || Math.abs(h.dy) / ms > .6)) return sluit(); d.classList.remove('trekt_'); d.style.removeProperty('--dicht'); const m = img(); if (m) { m.style.transition = `transform .3s ${FOTOVEER}`; m.style.transform = ''; } return; }
    if (h.soort || weg) return; const t = performance.now();
    if (e.pointerType === 'mouse') { if (!h.op) return sluit(); return zoom(z > 1 ? 1 : 2.5, e.clientX, e.clientY, true); }
    if (t - tik.t < 320 && Math.hypot(e.clientX - tik.x, e.clientY - tik.y) < 40) { clearTimeout(tik.w); tik = { t: 0 }; return zoom(z > 1 ? 1 : 2.5, e.clientX, e.clientY, true); }
    tik = { t, x: e.clientX, y: e.clientY, w: setTimeout(() => d.classList.toggle('kaal_'), 330) }; // één tik: balk weg of terug
  };
  baan.addEventListener('pointerup', los); baan.addEventListener('pointercancel', los);
  for (const t of ['touchstart', 'touchend']) baan.addEventListener(t, e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false }); // iOS mag hier zelf niets doen
  d.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(z * Math.exp(-e.deltaY * .012), e.clientX, e.clientY); else if (z > 1) { x -= e.deltaX; y -= e.deltaY; zet(); } }, { passive: false });
  d.addEventListener('keydown', e => { const f = { ArrowLeft: () => naar(nr - 1), ArrowRight: () => naar(nr + 1), '+': () => zoom(z * 1.5, innerWidth / 2, innerHeight / 2, true), '=': () => zoom(z * 1.5, innerWidth / 2, innerHeight / 2, true), '-': () => zoom(z / 1.5, innerWidth / 2, innerHeight / 2, true) }[e.key]; if (f && !pop) { e.preventDefault(); f(); } });
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); });
  addEventListener('resize', function r() { if (!d.isConnected) return removeEventListener('resize', r); z = 1; x = y = 0; zet(); plaats(); });

  d.showModal(); toon(); plaats(); sluitK.focus({ preventScroll: true });
  if (!rustig()) {
    const m = img(); d.classList.add('open_'); const groei = () => { const v = vorm(); if (v) m.animate([v, heel], { duration: 320, easing: FOTOVEER }); };
    if (klein?.naturalWidth && klein.src) { m.src = klein.src; (m.decode ? m.decode() : Promise.resolve()).then(groei, () => {}); }
  }
}
