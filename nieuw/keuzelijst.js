// Eigen keuzelijst in de stijl van Gradus. Vervangt vanzelf elke <select> die op de pagina komt (app en beheer).
// De <select> zelf blijft verborgen bestaan en houdt de waarde bij, zodat formulieren gewoon blijven werken.
(() => {
  let open = null; // { s, k, lijst }
  const maak = (soort, klas, tekst) => { const n = document.createElement(soort); if (klas) n.className = klas; if (tekst !== undefined) n.textContent = tekst; return n; };
  const plat = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pijl = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function sluit(terug) {
    if (!open) return;
    const { k, lijst, blad } = open; open = null;
    if (blad) { blad.dicht(); k.setAttribute('aria-expanded', 'false'); k.removeAttribute('aria-activedescendant'); if (terug && k.isConnected) k.focus({ preventScroll: true }); return; }
    // Kort laten uitvloeien in plaats van in één klap weg.
    lijst.style.pointerEvents = 'none'; lijst.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    const weg = lijst.animate?.([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.98)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
    if (weg) { weg.onfinish = weg.oncancel = () => lijst.remove(); setTimeout(() => lijst.remove(), 250); } else lijst.remove();
    k.setAttribute('aria-expanded', 'false'); k.removeAttribute('aria-activedescendant');
    if (terug && k.isConnected) k.focus({ preventScroll: true });
  }
  function toon(s, k) {
    sluit();
    const lijst = maak('div', 'zweefvak kslijst'), rol = maak('div', 'ksrol'), zoek = s.options.length > 12 ? maak('input', 'kszoek') : null, rijen = [];
    rol.setAttribute('role', 'listbox'); rol.id = 'ksrol'; k.setAttribute('aria-controls', 'ksrol');
    const kies = o => { if (o.disabled) return; const anders = s.value !== o.value; s.value = o.value; sluit(true); if (anders) { s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); } };
    for (const kind of s.children) {
      const groep = kind.tagName === 'OPTGROUP'; let kop = null;
      if (groep) { kop = maak('small', 'ksgroep', kind.label); rol.append(kop); }
      for (const o of groep ? kind.children : [kind]) {
        const r = maak('div', 'ksrij'); r.append(maak('span', '', o.text)); r.id = 'ks' + rijen.length;
        r.setAttribute('role', 'option'); r.setAttribute('aria-selected', o.selected); if (o.disabled) r.setAttribute('aria-disabled', 'true');
        r.onclick = e => { e.preventDefault(); e.stopPropagation(); kies(o); };
        r.onpointermove = e => { if (e.pointerType === 'mouse') merk(rijen.findIndex(x => x.r === r), false); };
        rijen.push({ r, o, kop }); rol.append(r);
      }
    }
    let nr = -1;
    const merk = (i, rolMee = true) => { rijen[nr]?.r.classList.remove('ksnu'); nr = i; const x = rijen[nr]; if (!x) return; x.r.classList.add('ksnu'); (zoek || k).setAttribute('aria-activedescendant', x.r.id); if (rolMee) x.r.scrollIntoView({ block: 'nearest' }); };
    const stap = s_ => { const z = rijen.map((x, i) => i).filter(i => !rijen[i].r.hidden && !rijen[i].o.disabled); if (z.length) merk(z[(z.indexOf(nr) + s_ + z.length) % z.length] ?? z[0]); };
    let typ = '', typTijd;
    const toets = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); stap(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter' || e.key === ' ' && !zoek) { e.preventDefault(); if (rijen[nr]) kies(rijen[nr].o); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluit(true); }
      else if (e.key === 'Tab') sluit(true);
      else if (!zoek && e.key.length === 1 && !e.metaKey && !e.ctrlKey) { clearTimeout(typTijd); typ += plat(e.key); typTijd = setTimeout(() => { typ = ''; }, 700); const i = rijen.findIndex(x => plat(x.o.text).startsWith(typ)); if (i >= 0) merk(i); }
    };
    if (zoek) {
      Object.assign(zoek, { type: 'search', placeholder: 'Zoeken…', autocomplete: 'off' }); zoek.setAttribute('aria-label', 'Zoek in de lijst'); lijst.append(zoek);
      zoek.oninput = e => { e.stopPropagation(); const q = plat(zoek.value.trim()); rijen.forEach(x => { x.r.hidden = !plat(x.o.text).includes(q); }); rijen.forEach(x => { if (x.kop) x.kop.hidden = !rijen.some(y => y.kop === x.kop && !y.r.hidden); }); merk(rijen.findIndex(x => !x.r.hidden)); };
      zoek.onkeydown = toets;
    }
    lijst.append(rol);
    if (matchMedia('(max-width:820px)').matches) return toonBlad(s, k, lijst, rol, zoek, toets, () => merk(rijen.findIndex(x => x.o.selected)), () => rijen[nr]?.r);
    // Binnen een open venster moet de lijst in dat venster zitten, anders kan je er niet op klikken.
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(lijst);
    if ('showPopover' in lijst) { lijst.popover = 'manual'; lijst.showPopover(); }
    const r = k.getBoundingClientRect(), vv = window.visualViewport, h = vv ? vv.height + vv.offsetTop : innerHeight, onder = h - r.bottom - 14, boven = r.top - 14;
    const naarOnder = onder >= Math.min(260, lijst.scrollHeight) || onder >= boven;
    lijst.style.minWidth = Math.min(r.width, innerWidth - 16) + 'px'; if (r.width >= 280) lijst.style.maxWidth = lijst.style.minWidth; // even breed als het veld
    lijst.style.maxHeight = Math.min(360, Math.max(140, naarOnder ? onder : boven)) + 'px';
    lijst.style.left = Math.max(8, Math.min(innerWidth - lijst.offsetWidth - 8, r.left)) + 'px';
    if (naarOnder) lijst.style.top = r.bottom + 6 + 'px'; else { lijst.style.top = 'auto'; lijst.style.bottom = innerHeight - r.top + 6 + 'px'; } lijst.style.transformOrigin = naarOnder ? 'top' : 'bottom';
    k.setAttribute('aria-expanded', 'true'); open = { s, k, lijst, toets, t: performance.now() };
    merk(rijen.findIndex(x => x.o.selected));
    const gekozen = rijen[nr]?.r; if (gekozen) rol.scrollTop = gekozen.offsetTop - rol.clientHeight / 2;
    if (zoek && matchMedia('(hover:hover) and (pointer:fine)').matches) zoek.focus({ preventScroll: true });
  }
  // Op gsm komt de lijst altijd als blad van onderaan: hij springt niet meer naar boven of onder en ligt nooit half achter het menu.
  function toonBlad(s, k, lijst, rol, zoek, toets, merkNu, gekozen) {
    const laag = maak('div', 'ksblad'), kop = maak('div', 'ksbladkop'), x = maak('button', 'ksbladweg'), rust = document.documentElement.dataset.beweging === 'rustig'; lijst.className = 'ksbladlijst';
    x.type = 'button'; x.setAttribute('aria-label', 'Sluiten'); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; x.onclick = e => { e.preventDefault(); e.stopPropagation(); sluit(); };
    kop.append(maak('b', '', k._naam || 'Kies'), x); lijst.prepend(kop); laag.append(lijst); laag.setAttribute('role', 'dialog'); laag.setAttribute('aria-modal', 'true'); laag.setAttribute('aria-label', k._naam || 'Kies');
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(laag); if ('showPopover' in laag) { laag.popover = 'manual'; laag.showPopover(); } window.balkKleur?.();
    laag.addEventListener('click', e => { e.stopPropagation(); if (e.target === laag) { e.preventDefault(); sluit(); } });
    for (const t of ['pointerdown', 'touchend']) laag.addEventListener(t, e => e.stopPropagation());
    let y0 = null, dy = 0; const veer = 'cubic-bezier(.22,1,.36,1)'; // naar beneden trekken sluit
    laag.addEventListener('touchstart', e => { e.stopPropagation(); y0 = e.touches.length === 1 && !(rol.contains(e.target) && rol.scrollTop > 0) && e.target.tagName !== 'INPUT' ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    laag.addEventListener('touchmove', e => { e.stopPropagation(); if (y0 === null) { if (!rol.contains(e.target) && e.cancelable) e.preventDefault(); return; } dy = e.touches[0].clientY - y0; if (dy < 0 && rol.contains(e.target)) { y0 = null; lijst.style.transform = ''; return; } if (e.cancelable) e.preventDefault(); lijst.style.transition = 'none'; lijst.style.transform = `translateY(${Math.max(0, dy)}px)`; }, { passive: false });
    laag.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; if (dy > 90) return sluit(); lijst.style.transition = `transform .28s ${veer}`; lijst.style.transform = ''; });
    const dicht = () => { laag.style.pointerEvents = 'none'; laag.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); if (rust || !laag.animate) { laag.remove(); window.balkKleur?.(); return; } const nu = lijst.style.transform || 'none'; lijst.style.transition = 'none'; laag.classList.add('weg_'); window.balkKleur?.(); lijst.animate([{ transform: nu }, { transform: 'translateY(100%)' }], { duration: 210, easing: 'ease-in', fill: 'forwards' }).onfinish = () => laag.remove(); setTimeout(() => laag.remove(), 400); };
    k.setAttribute('aria-expanded', 'true'); open = { s, k, lijst: laag, toets, t: performance.now(), blad: { dicht } }; merkNu(); const g = gekozen(); if (g) rol.scrollTop = g.offsetTop - rol.clientHeight / 2 + g.offsetHeight / 2;
    if (!rust) lijst.animate?.([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: veer });
  }

  // Indrukken: elke knop zakt evenveel pixels in. Anders krimpt een brede knop zichtbaar van de randen weg.
  document.addEventListener('pointerdown', e => { const b = e.target.closest?.('button'); if (b) b.style.setProperty('--druk', Math.max(.95, 1 - 7 / Math.max(b.offsetWidth, 1)).toFixed(4)); }, true);
  document.addEventListener('pointerdown', e => { if (open && !open.lijst.contains(e.target) && !open.k.contains(e.target)) sluit(); }, true);
  document.addEventListener('scroll', e => { if (open && !open.lijst.contains(e.target) && performance.now() - open.t > 300) sluit(); }, true);
  addEventListener('resize', () => { if (open && !open.blad && !open.lijst.contains(document.activeElement)) sluit(); });

  const waarde = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  function vervang(s) {
    if (s._ks || s.multiple || s.size > 1 || s.hidden && s.closest('.keuzeseg')) return;
    const k = maak('button', 'ksknop ' + s.className), t = maak('span', 'kstekst'); s._ks = k; k.type = 'button';
    k.append(t); k.insertAdjacentHTML('beforeend', pijl);
    k.setAttribute('role', 'combobox'); k.setAttribute('aria-haspopup', 'listbox'); k.setAttribute('aria-expanded', 'false');
    const lab = s.closest('label'), naam = s.getAttribute('aria-label') || (lab ? [...lab.childNodes].filter(n => n !== s && n.nodeType === 3 || n.nodeName === 'SPAN').map(n => n.textContent).join(' ').trim() : '');
    const zet = () => { const nu = s.selectedOptions[0]?.text || ''; if (t.textContent !== nu) t.textContent = nu; k.setAttribute('aria-label', (naam ? naam + ': ' : '') + nu); k.disabled = s.disabled; k.hidden = s.hidden; };
    Object.defineProperty(s, 'value', { configurable: true, get() { return waarde.get.call(this); }, set(v) { waarde.set.call(this, v); zet(); } });
    s.addEventListener('change', zet); new MutationObserver(zet).observe(s, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'label'] });
    k.onclick = e => { e.preventDefault(); e.stopPropagation(); open?.k === k ? sluit() : toon(s, k); };
    k.onkeydown = e => { if (open?.k === k) open.toets(e); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); toon(s, k); } };
    k._naam = naam; s.classList.add('ksbron'); s.before(k); s.focus = () => k.focus(); zet();
  }
  const zoekAf = n => { if (n.nodeType !== 1) return; if (n.tagName === 'SELECT') vervang(n); else n.querySelectorAll?.('select').forEach(vervang); };
  new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(zoekAf); if (open && !open.k.isConnected) sluit(); }).observe(document.documentElement, { childList: true, subtree: true });
  zoekAf(document.documentElement);
  window.keuzelijstOpen = () => !!open;
})();
