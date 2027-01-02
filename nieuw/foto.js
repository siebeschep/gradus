// Een foto groot bekijken in de app zelf: ze groeit uit het kleine beeld. Knijpen of dubbeltikken om in te zoomen,
// vegen naar de volgende, naar beneden trekken of ✕ om te sluiten.
// Video's spelen af in dezelfde weergave. Een foto of video: { id, naam (van het bestand), video, titel, sub, src: () => Promise<adres>, acties: () => [[naam, doe, rood]] }
const FOTOVEER = 'cubic-bezier(.22,1,.36,1)';
const fotoKnop = (p, naam, f) => { const k = knop('fotoknop_', f, ikoon(p)); k.setAttribute('aria-label', naam); if (muis()) k.dataset.tip = naam; return k; };
const GELUID = ['M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11', 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5']; // aan, uit
// Bewaren of delen op gsm, downloaden op laptop. nu(): { naam, blob: () => Promise<Blob> }
function bewaarKnop(nu) {
  const deelt = navigator.canShare && !muis();
  return fotoKnop(deelt ? 'M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1' : 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', deelt ? 'Bewaren of delen' : 'Downloaden', async () => {
    const f = nu(); let b; try { b = await f.blob(); } catch (_) {} if (!b) return meldFout('Het bestand kan niet worden opgehaald. Controleer je internet.');
    if (deelt) { const bestand = new File([b], f.naam, { type: b.type || 'application/octet-stream' }); if (navigator.canShare({ files: [bestand] })) return navigator.share({ files: [bestand] }).catch(e => { if (e?.name === 'NotAllowedError') toast('Klaar. Tik opnieuw om te bewaren of te delen.'); }); }
    const u = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), { href: u, download: f.naam }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  });
}
function toonFoto(lijst, id, klein) {
  if (document.querySelector('dialog.fotokijk')) return;
  let nr = Math.max(0, lijst.findIndex(f => f.id === id)), z = 1, x = 0, y = 0, dicht = false; const blobs = new Map();
  const d = el('dialog', 'fotokijk'), baan = el('div', 'fotobaan'), titel = el('b', 'knip'), sub = el('span', 'knip'), tel = el('small', '');
  const ic = fotoKnop;
  const sluitK = ic('M6 6l12 12M18 6L6 18', 'Sluiten', () => sluit()), deelK = bewaarKnop(() => ({ naam: nu().naam, blob: () => haal(nu()) }));
  const meerK = ic('M5.500 12h.1M12 12h.1M18.500 12h.1', 'Meer acties', () => { if (pop?.van === meerK) return sluitPop(); openMenu(meerK.getBoundingClientRect(), nu().acties().map(a => a && [a[0], () => { sluit(true); a[1](); }, a[2]]), meerK); }); meerK.classList.add('fotomeer');
  const vorige = ic('M15 5l-7 7 7 7', 'Vorige foto', () => naar(nr - 1)), volgende = ic('M9 5l7 7-7 7', 'Volgende foto', () => naar(nr + 1)); vorige.classList.add('fotopijl', 'links_'); volgende.classList.add('fotopijl');
  const kop = el('header', 'fotokop', el('div', 'groei', titel, sub), tel, deelK, meerK, sluitK), nu = () => lijst[nr];
  const vakken = lijst.map(f => { const v = el('div', 'fotovlak'); v.dataset.id = f.id; return v; }); baan.append(...vakken);
  d.append(baan, kop, vorige, volgende); d.setAttribute('aria-label', 'Foto'); document.body.append(d);
  const img = (i = nr) => vakken[i]?.querySelector('img,video');
  function laad(i) {
    const f = lijst[i], v = vakken[i]; if (!f || v.firstChild) return; const m = el(f.video ? 'video' : 'img'); m.alt = f.naam; m.draggable = false; v.append(m); v.classList.add('laadt_');
    const klaar = () => v.classList.remove('laadt_'), mis = () => { klaar(); v.replaceChildren(el('p', '', f.video && navigator.onLine !== false ? 'Deze video kan hier niet afspelen. Je kan hem bovenaan wel downloaden of delen.' : `Deze ${f.video ? 'video' : 'foto'} laadt niet. Controleer je internet.`)); if (i === nr) toonBalk(); };
    if (f.video) { Object.assign(m, { playsInline: true, preload: 'metadata' }); m.setAttribute('aria-label', f.naam); m.onloadedmetadata = () => { klaar(); if (m.videoWidth) videoMaat(m, m.videoWidth, m.videoHeight); if (i === nr) toonBalk(); }; for (const g of ['play', 'pause', 'ended', 'timeupdate', 'volumechange']) m.addEventListener(g, () => i === nr && toonBalk()); }
    m.onload = klaar; m.onerror = mis;
    f.src().then(u => { m.src = u + (f.video ? '#t=0.001' : ''); if (f.video && start === f.id) { start = null; m.play().catch(() => {}); } }, mis);
  }
  // Een video: afspelen, spoelen en geluid in een balk onderaan.
  let start = lijst[nr]?.video ? lijst[nr].id : null, spoelt = false, kaalTijd = 0;
  const videoMaat = (m, w, h) => { m._w = w; m._h = h; const ruim = matchMedia('(hover:hover) and (min-width:1000px)').matches, s = Math.min((d.clientWidth - (ruim ? 176 : 0)) / w, (d.clientHeight - (ruim ? 190 : 0)) / h); m.style.width = Math.round(w * s) + 'px'; m.style.height = Math.round(h * s) + 'px'; };
  const PAUZE = 'M9 5v14M15 5v14', SPEEL = 'M8 5l11 7-11 7z', tijd_ = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, film = () => { const m = img(); return m?.tagName === 'VIDEO' ? m : null; };
  const speel = () => { const m = film(); if (!m) return; m.paused ? m.play().catch(() => {}) : m.pause(); }, speelK = ic(SPEEL, 'Afspelen', speel), grootK = ic(SPEEL, 'Afspelen', speel), stilK = ic(GELUID[0], 'Geluid uit', () => { const m = film(); if (m) m.muted = !m.muted; }), spoel = el('input'), van_ = el('span', '', '0:00'), tot_ = el('span', '', '0:00');
  Object.assign(spoel, { type: 'range', min: 0, max: 1000, value: 0 }); spoel.setAttribute('aria-label', 'Plaats in de video'); grootK.classList.add('videogroot'); grootK.tabIndex = -1; delete grootK.dataset.tip;
  spoel.oninput = () => { const m = film(); if (m?.duration) { spoelt = true; m.currentTime = spoel.value / 1000 * m.duration; toonBalk(); } }; spoel.onchange = () => { spoelt = false; };
  const videobalk = el('div', 'videobalk', speelK, van_, spoel, tot_, stilK); d.append(videobalk, grootK);
  function toonBalk() {
    const m = film(); videobalk.hidden = !m; grootK.hidden = !m || !m.paused || spoelt || vakken[nr].classList.contains('laadt_'); d.classList.toggle('film_', !!m); clearTimeout(kaalTijd); if (!m) return;
    const p = m.duration ? m.currentTime / m.duration : 0, t = m.paused ? 'Afspelen' : 'Pauzeren'; if (!spoelt) spoel.value = Math.round(p * 1000); spoel.style.setProperty('--deel', p * 100 + '%'); van_.textContent = tijd_(m.currentTime); tot_.textContent = tijd_(m.duration);
    if (speelK.getAttribute('aria-label') !== t) { speelK.setAttribute('aria-label', t); if (muis()) speelK.dataset.tip = t; speelK.replaceChildren(ikoon(m.paused ? SPEEL : PAUZE)); } const g = m.muted ? 'Geluid aan' : 'Geluid uit'; if (stilK.getAttribute('aria-label') !== g) { stilK.setAttribute('aria-label', g); if (muis()) stilK.dataset.tip = g; stilK.replaceChildren(ikoon(GELUID[+m.muted])); }
    if (m.paused) d.classList.remove('kaal_'); else if (!d.classList.contains('kaal_')) wachtKaal();
  }
  let laatstBewogen = performance.now(); const wachtKaal = () => { const rest = 2600 - (performance.now() - laatstBewogen); kaalTijd = setTimeout(() => { if (film() && !film().paused && !pop && !spoelt) d.classList.add('kaal_'); }, Math.max(60, rest)); };
  d.addEventListener('pointermove', e => { laatstBewogen = performance.now(); if (e.pointerType === 'mouse' && film() && d.classList.contains('kaal_')) { d.classList.remove('kaal_'); toonBalk(); } }); d.addEventListener('pointerdown', () => { laatstBewogen = performance.now(); }, true);

  // Alvast ophalen: delen mag van iOS enkel meteen na je tik.
  const haal = f => { if (!blobs.has(f.id)) blobs.set(f.id, f.src().then(u => fetch(u)).then(r => r.blob()).catch(() => null)); return blobs.get(f.id); };
  function toon() {
    const f = nu(); titel.textContent = f.titel || f.naam; sub.textContent = f.sub || ''; tel.textContent = lijst.length > 1 ? `${nr + 1} van ${lijst.length}` : ''; meerK.hidden = !(f.acties?.() || []).filter(Boolean).length;
    vorige.hidden = nr === 0; volgende.hidden = nr === lijst.length - 1; for (const i of [nr, nr - 1, nr + 1]) laad(i); if (!f.video) haal(f); toonBalk();
  }
  const plaats = (dx = 0, zacht) => { baan.style.transition = zacht && !rustig() ? `transform var(--gewoon) ${FOTOVEER}` : 'none'; baan.style.transform = `translateX(calc(${-nr * 100}% + ${-nr * 16}px + ${dx}px))`; };
  // Inzoomen: nooit verder dan de rand van de foto.
  function zet(zacht) {
    const m = img(); if (!m || m.tagName === 'VIDEO') { z = 1; x = y = 0; return; } const w = m.offsetWidth * z, h = m.offsetHeight * z, mx = Math.max(0, (w - d.clientWidth) / 2), my = Math.max(0, (h - d.clientHeight) / 2);
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); m.style.transition = zacht && !rustig() ? `transform var(--gewoon) ${FOTOVEER}` : 'none'; m.style.transform = z === 1 ? '' : `translate(${x}px,${y}px) scale(${z})`; d.classList.toggle('groot_', z > 1);
  }
  const zoom = (naar_, px, py, zacht) => { const oud = z, cx = px - d.clientWidth / 2, cy = py - d.clientHeight / 2; z = Math.max(1, Math.min(6, naar_)); x = cx - (cx - x) * z / oud; y = cy - (cy - y) * z / oud; if (z === 1) x = y = 0; zet(zacht); };
  function naar(n) { n = Math.max(0, Math.min(lijst.length - 1, n)); sluitPop(); if (n !== nr) { const m = img(); m?.pause?.(); start = null; d.classList.remove('kaal_'); z = 1; x = y = 0; if (m) { m.style.transition = 'none'; m.style.transform = ''; } d.classList.remove('groot_'); nr = n; toon(); } plaats(0, true); }

  // Van en naar het kleine beeld, met dezelfde uitsnede.
  function vorm() {
    const m = img(), k = document.querySelector(`[data-foto="${CSS.escape(String(nu().id))}"] :is(img,video)`) || (nu().id === id ? klein : null); if (!(m?.naturalWidth || m?._w) || !k?.isConnected) return null;
    const a = k.getBoundingClientRect(), b = m.getBoundingClientRect(); if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return null;
    const s = Math.max(a.width / b.width, a.height / b.height), ix = Math.max(0, (b.width - a.width / s) / 2), iy = Math.max(0, (b.height - a.height / s) / 2);
    return { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${20 / s}px)` };
  }
  const heel = { transform: 'none', clipPath: 'inset(0px 0px round 0px)' };
  function sluit(snel) {
    if (dicht) return; dicht = true; sluitPop(); clearTimeout(kaalTijd); lijst.forEach((_, i) => img(i)?.pause?.()); const weg = () => { if (!d.isConnected) return; lijst.forEach((_, i) => { const m = img(i); if (m?.pause) { m.removeAttribute('src'); m.load(); } }); d.close(); d.remove(); klein?.closest('button')?.focus({ preventScroll: true }); };
    if (snel || rustig()) return weg(); const m = img(), sleep = m?.style.transform || 'none'; if (m) { m.style.transition = 'none'; m.style.transform = ''; } const v = vorm(); d.classList.add('dicht_'); balkKleur();
    const a = m && v ? m.animate([{ transform: sleep, clipPath: heel.clipPath }, v], { duration: GEWOON, easing: FOTOVEER, fill: 'forwards' }) : d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SNEL, fill: 'forwards' }); a.onfinish = weg; setTimeout(weg, 500);
  }

  // Vingers en muis.
  const vingers = new Map(); let g = null, tik = { t: 0 };
  baan.addEventListener('pointerdown', e => {
    if (e.button || dicht) return; sluitPop(); baan.setPointerCapture?.(e.pointerId); vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const v = [...vingers.values()];
    if (v.length === 2) g = { soort: 'knijp', af: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y), z, mx: (v[0].x + v[1].x) / 2, my: (v[0].y + v[1].y) / 2 };
    else if (v.length === 1) g = { soort: '', x: e.clientX, y: e.clientY, x0: x, y0: y, t: performance.now(), dx: 0, dy: 0, op: ['IMG', 'VIDEO'].includes(e.target.tagName) };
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
    if (h.soort === 'trek') { if (!weg && (Math.abs(h.dy) > 110 || Math.abs(h.dy) / ms > .6)) return sluit(); d.classList.remove('trekt_'); d.style.removeProperty('--dicht'); const m = img(); if (m) { m.style.transition = `transform var(--gewoon) ${FOTOVEER}`; m.style.transform = ''; } return; }
    if (h.soort || weg) return; const t = performance.now();
    if (h.op && film()) { if (d.classList.contains('kaal_') && e.pointerType !== 'mouse') { d.classList.remove('kaal_'); return toonBalk(); } return speel(); }
    if (e.pointerType === 'mouse') { if (!h.op) return sluit(); return zoom(z > 1 ? 1 : 2.5, e.clientX, e.clientY, true); }
    if (t - tik.t < 320 && Math.hypot(e.clientX - tik.x, e.clientY - tik.y) < 40) { clearTimeout(tik.w); tik = { t: 0 }; return zoom(z > 1 ? 1 : 2.5, e.clientX, e.clientY, true); }
    tik = { t, x: e.clientX, y: e.clientY, w: setTimeout(() => d.classList.toggle('kaal_'), 330) }; // één tik: balk weg of terug
  };
  baan.addEventListener('pointerup', los); baan.addEventListener('pointercancel', los);
  for (const t of ['touchstart', 'touchend']) baan.addEventListener(t, e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false }); // iOS mag hier zelf niets doen
  d.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(z * Math.exp(-e.deltaY * .012), e.clientX, e.clientY); else if (z > 1) { x -= e.deltaX; y -= e.deltaY; zet(); } }, { passive: false });
  d.addEventListener('keydown', e => { const f = { ...(film() && !e.target.closest('button') ? { ' ': speel } : {}), ArrowLeft: () => naar(nr - 1), ArrowRight: () => naar(nr + 1), '+': () => zoom(z * 1.5, innerWidth / 2, innerHeight / 2, true), '=': () => zoom(z * 1.5, innerWidth / 2, innerHeight / 2, true), '-': () => zoom(z / 1.5, innerWidth / 2, innerHeight / 2, true) }[e.key]; if (f && !pop && e.target !== spoel) { e.preventDefault(); f(); } });
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); });
  addEventListener('resize', function r() { if (!d.isConnected) return removeEventListener('resize', r); z = 1; x = y = 0; zet(); plaats(); d.querySelectorAll('video').forEach(m => m._w && videoMaat(m, m._w, m._h)); });

  d.showModal(); toon(); plaats(); sluitK.focus({ preventScroll: true });
  if (!rustig()) {
    const m = img(); d.classList.add('open_'); const groei = () => { const v = vorm(); if (v) m.animate([v, heel], { duration: GEWOON, easing: FOTOVEER }); };
    if (klein?.videoWidth && m) { videoMaat(m, klein.videoWidth, klein.videoHeight); try { const c = Object.assign(document.createElement('canvas'), { width: klein.videoWidth, height: klein.videoHeight }); c.getContext('2d').drawImage(klein, 0, 0); m.poster = c.toDataURL('image/jpeg', .8); } catch (_) {} groei(); }
    else if (klein?.naturalWidth && klein.src) { m.src = klein.src; (m.decode ? m.decode() : Promise.resolve()).then(groei, () => {}); }
  }
}
