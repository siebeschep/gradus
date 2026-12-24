// Gsm-patronen: naar beneden trekken om te vernieuwen, snelplus (speed dial), kaartenrij (carousel),
// veegacties op een punt en een skelet in de vorm van het scherm dat laadt.
// Wordt vóór app.js geladen: hier staan enkel functies en luisteraars, die pas later lopen.

// ---------- naar beneden trekken om te vernieuwen ----------
(() => {
  let s = null, bezig_ = false;
  const DREMPEL = 62;
  const lus = () => $('treklus') || (() => { const n = el('div', '', ikoon('M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5')); n.id = 'treklus'; n.setAttribute('role', 'status'); document.body.append(n); return n; })();
  const zet = (y, zacht) => {
    const n = lus(), v = $('scherm').style, r = Math.min(1, y / DREMPEL);
    v.transition = n.style.transition = zacht ? 'transform .28s var(--glad),opacity .2s' : 'none';
    v.transform = y ? `translateY(${y}px)` : ''; n.style.opacity = r; n.style.transform = `translate(-50%,${y / 2 - 18}px) rotate(${r * 270}deg) scale(${.6 + r * .4})`;
    n.classList.toggle('raak', y >= DREMPEL);
  };
  const terug = () => { zet(0, true); setTimeout(() => { if (!s && !bezig_) { $('scherm').style.transition = ''; $('treklus')?.remove(); } }, 300); };
  // Staat alles tussen je vinger en het scherm helemaal bovenaan?
  const bovenaan = n => { if (schuiver().scrollTop > 0) return false; for (; n && n.id !== 'scherm'; n = n.parentElement) if (n.scrollTop > 0 || n.matches?.('.chatlijst')) return false; return true; };
  function beweeg(e) {
    if (!s) return;
    const dy = e.touches[0].clientY - s.y, dx = e.touches[0].clientX - s.x;
    if (!s.aan) {
      if (e.touches.length > 1 || dy < 0 || Math.abs(dx) > Math.abs(dy)) return stop();
      if (e.cancelable) e.preventDefault(); // anders veert iOS zelf al door
      if (dy < 10) return;
      s.aan = true; lus().style.top = $('scherm').getBoundingClientRect().top + 'px';
    }
    if (e.cancelable) e.preventDefault();
    const y = Math.max(0, dy - 10), ver = Math.min(96, y * .5); // hoe verder, hoe stroever
    if (ver >= DREMPEL && s.ver < DREMPEL) navigator.vibrate?.(8);
    s.ver = ver; zet(ver);
  }
  function stop() { if (!s) return; const n = s.n; s = null; n.removeEventListener('touchmove', beweeg); n.removeEventListener('touchend', los); n.removeEventListener('touchcancel', los); }
  async function los(e) {
    if (!s) return; const { aan: a, ver } = s; stop(); if (!a) return;
    if (e.type === 'touchcancel' || ver < DREMPEL) return terug();
    bezig_ = true; zet(52, true); lus().classList.add('draait'); lus().setAttribute('aria-label', 'Vernieuwen');
    await Promise.all([ververs(), new Promise(r => setTimeout(r, 650))]);
    bezig_ = false; $('treklus')?.classList.remove('draait'); terug();
    if (navigator.onLine !== false && !laadFout) toast('Bijgewerkt.' + (gekoppeld && laatstOpgehaald ? ' Laatst uit Smartschool: ' + wanneer(laatstOpgehaald) + '.' : ''));
  }
  document.addEventListener('touchstart', e => {
    const n = e.target;
    if (s || bezig_ || !geladen || !smal() || e.touches.length !== 1 || !n.closest?.('main') || document.querySelector('dialog[open]') || pop || n.closest('input,textarea,select') || !bovenaan(n)) return;
    s = { n, x: e.touches[0].clientX, y: e.touches[0].clientY, ver: 0 };
    n.addEventListener('touchmove', beweeg, { passive: false }); n.addEventListener('touchend', los); n.addEventListener('touchcancel', los);
  }, { passive: true });
})();

// ---------- snelplus: één ronde knop, de keuzes klappen erboven open ----------
const PLUSJES = {
  taak: ['Taak', 'M5 5h14v14H5zM9 12l2.2 2.2L15.5 10'], toets: ['Toets', 'M7 3h8l4 4v14H7zM10 12h6M10 16h4'], examen: ['Examen', 'M12 4l9 5-9 5-9-5zM7 11.5V16c3 2.5 7 2.5 10 0v-4.5'],
  meebrengen: ['Meebrengen', 'M5 9h14v11H5zM9 9V7a3 3 0 0 1 6 0v2'], afspraak: ['Afspraak', 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4'], vrij: ['Vrije dag', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1M12 20v1M3 12h1M20 12h1'],
  punt: ['Punt', 'M5 19V11M12 19V5M19 19v-6'] };
function plusKeuzes() {
  const agenda_ = aan('agenda'), punt = aan('punten') && 'punt';
  const gewoon = [agenda_ && 'taak', agenda_ && 'toets', punt, agenda_ && 'afspraak'];
  return ({ punten: [punt, agenda_ && 'toets', agenda_ && 'taak'], agenda: agenda_ ? ['taak', 'toets', 'examen', 'meebrengen', 'afspraak', 'vrij'] : [] }[scherm] || gewoon).filter(Boolean);
}
function kiesPlus(s) {
  if (s === 'punt') return snelPunt()[1]();
  const [soort, type] = AGENDASOORT[s]; bewerk('agenda', null, { soort, type, heleDag: s === 'vrij' });
}
function sluitPlus(terug) {
  const n = $('snelplus'); if (!n?.classList.contains('open')) return;
  n.classList.remove('open'); const k = n.querySelector('.plusrond'); k.setAttribute('aria-expanded', 'false'); k.setAttribute('aria-label', 'Toevoegen'); n.querySelector('.pluslijst').inert = true;
  if (terug) k.focus({ preventScroll: true });
}
// Op gsm op elk scherm, naast de navigatiebalk; op de laptop enkel bij Vandaag, want elders staat de knop al bovenaan.
function tekenPlus() {
  const l = geladen && (smal() || scherm === 'vandaag') ? plusKeuzes() : [], sleutel = scherm + l.join() + isHoger();
  document.body.classList.toggle('metplus', !!l.length);
  const oud = $('snelplus'); if (oud?.dataset.sleutel === sleutel) return;
  oud?.remove(); if (!l.length) return;
  const rond = knop('plusrond', () => {
    if (n.classList.contains('open')) return sluitPlus();
    sluitPop(); n.classList.add('open'); rond.setAttribute('aria-expanded', 'true'); rond.setAttribute('aria-label', 'Sluiten'); lijst_.inert = false; navigator.vibrate?.(6);
  }, ikoon('M12 5v14M5 12h14'));
  rond.setAttribute('aria-expanded', 'false'); rond.setAttribute('aria-label', 'Toevoegen');
  const lijst_ = el('div', 'pluslijst', ...l.map((s, i) => { const naam = s === 'punt' && isHoger() ? 'Vak' : PLUSJES[s][0], k = knop('pluskeus', () => { sluitPlus(); kiesPlus(s); }, el('span', 'plusnaam', naam), el('span', 'plusicoon', ikoon(PLUSJES[s][1]))); k.style.setProperty('--nr', l.length - 1 - i); return k; }));
  lijst_.inert = true;
  const waas = el('div', 'pluswaas'); waas.onclick = () => sluitPlus();
  const n = el('div', '', waas, lijst_, rond); n.id = 'snelplus'; n.dataset.sleutel = sleutel; document.body.append(n);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('snelplus')?.classList.contains('open')) { e.preventDefault(); sluitPlus(true); } });
matchMedia('(max-width:820px)').addEventListener('change', () => { if (typeof geladen !== 'undefined' && geladen) tekenPlus(); });

// ---------- kaartenrij: opzij vegen, met bolletjes; op de laptop ook met pijlen ----------
const rijStand = new Map();
function kaartenRij(naam, kaarten) {
  const rij = el('div', 'snaprij', ...kaarten), stippen = el('div', 'snapstippen', ...kaarten.map((_, i) => { const k = knop('snapstip', () => naar(i)); k.setAttribute('aria-label', `Kaart ${i + 1} van ${kaarten.length}`); return k; }));
  const pijl = (t, stap, wat) => { const k = knop('snappijl', () => naar(nu() + stap), ikoon(t)); k.setAttribute('aria-label', wat); return k; };
  const vorige = pijl('M15 5l-7 7 7 7', -1, 'Vorige kaart'), volgende = pijl('M9 5l7 7-7 7', 1, 'Volgende kaart');
  const plek = k => k.offsetLeft - rij.firstChild.offsetLeft, max = () => rij.scrollWidth - rij.clientWidth;
  const nu = () => { const x = rij.scrollLeft; if (x >= max() - 2 && max() > 0) return kaarten.length - 1; let b = 0; kaarten.forEach((k, i) => { if (Math.abs(plek(k) - x) < Math.abs(plek(kaarten[b]) - x)) b = i; }); return b; };
  const naar = i => rij.scrollTo({ left: plek(kaarten[Math.max(0, Math.min(kaarten.length - 1, i))]), behavior: rustig() ? 'auto' : 'smooth' });
  const merk = () => { const i = nu(); [...stippen.children].forEach((k, j) => k.classList.toggle('aan', j === i)); vorige.disabled = rij.scrollLeft < 2; volgende.disabled = rij.scrollLeft >= max() - 2; vak.classList.toggle('past', max() < 2); };
  rij.addEventListener('scroll', () => { rijStand.set(naam, rij.scrollLeft); merk(); }, { passive: true });
  rij.setAttribute('role', 'group'); rij.setAttribute('aria-label', naam);
  const vak = el('div', 'snapvak', rij, el('div', 'snapvoet', vorige, stippen, volgende));
  new ResizeObserver((_, o) => { if (!rij.isConnected) return o.disconnect(); if (!rij._terug) { rij._terug = true; rij.scrollLeft = rijStand.get(naam) || 0; } merk(); }).observe(rij);
  return vak;
}
const puntKaart = p => {
  const k = el('div', 'snapkaart puntkaart ' + scoreNiveau(p), el('div', 'snapkop', el('small', 'knip', p.vak || ''), isNieuw(p) ? el('span', 'label nieuwlabel', 'Nieuw') : null), el('b', 'snapgetal', p.score || '–'), el('b', 'snapnaam', p.titel || 'Toets'), el('small', 'mut', [kort(p.datum), p.onderdeel, isFormatief(p) && 'formatief'].filter(Boolean).join(' · ')));
  return klikbaar(metMenu(metOpen(k, 'p' + p.id, () => detailPunt(p)), () => puntActies(p)), () => detailPunt(p));
};

// ---------- een punt naar links vegen: de acties komen tevoorschijn ----------
(() => {
  let s = null, open = null, slik = false;
  const dicht = () => { const k = open; open = null; if (!k) return; k.style.transition = 'transform .26s var(--glad)'; k.style.transform = ''; setTimeout(() => { if (open === k) return; k.querySelector(':scope>.rijacties')?.remove(); k.parentElement?.classList.remove('veegkaart'); k.style.transition = ''; }, 260); };
  const maak = k => {
    if (k.querySelector(':scope>.rijacties')) return;
    const l = k._menu().filter(Boolean).filter(([n]) => n !== 'Details').map(([naam, doe_, rood]) => knop(rood ? 'rood' : /meld/i.test(naam) ? 'meld' : /form|tellen/i.test(naam) ? 'form' : '', () => { dicht(); doe_(); }, naam.replace('Formatief maken', 'Formatief').replace('Toch laten meetellen', 'Meetellen')));
    k.append(el('div', 'rijacties', ...l)); k.parentElement.classList.add('veegkaart');
  };
  document.addEventListener('touchstart', e => {
    const n = e.target;
    if (open && !open.contains(n)) { dicht(); slik = true; setTimeout(() => slik = false, 500); }
    const k = n.closest?.('#scherm .toets'); s = null;
    if (!k?._menu || k.closest('.snaprij') || e.touches.length !== 1 || !smal() || n.closest('.rijacties')) return;
    s = { k, x: e.touches[0].clientX, y: e.touches[0].clientY, van: open === k ? -(k.querySelector(':scope>.rijacties')?.offsetWidth || 0) : 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.aan) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (dx > 0 && !s.van) { s = null; return; }
      s.aan = true; maak(s.k); s.w = s.k.querySelector(':scope>.rijacties').offsetWidth; s.k.style.transition = 'none';
    }
    let x = Math.min(0, s.van + dx); if (x < -s.w) x = -s.w + (x + s.w) * .3;
    s.nu = x; s.k.style.transform = `translateX(${x}px)`;
  }, { passive: true });
  const los = () => {
    if (!s) return; const { k, aan: a, w, nu, van } = s; s = null; if (!a) return;
    slik = true; setTimeout(() => slik = false, 350);
    if (van ? nu < -w * .75 : nu < -w * .35) { open = k; k.style.transition = 'transform .26s var(--glad)'; k.style.transform = `translateX(${-w}px)`; } else { open = k; dicht(); }
  };
  document.addEventListener('touchend', los); document.addEventListener('touchcancel', los);
  document.addEventListener('click', e => { if (e.target.closest?.('.rijacties')) return; if (slik || open) { if (open || slik) { e.preventDefault(); e.stopPropagation(); } dicht(); slik = false; } }, true);
  document.addEventListener('scroll', e => { if (open && !e.target.matches?.('.snaprij')) dicht(); }, { capture: true, passive: true });
})();

// ---------- skelet: grijze blokken op de plek waar straks alles staat ----------
function skeletVan(s) {
  const b = (h, w, extra = '') => { const n = el('i', extra); n.style.height = h + 'px'; if (w) n.style.width = w; return n; };
  const regel = i => el('div', 'skrij', b(40, '40px', 'rond'), el('div', 'groei', b(13, [72, 54, 64, 46, 68][i % 5] + '%'), b(10, '34%')), b(24, '52px'));
  const vak = (n, titel = '30%') => el('div', 'kaart', b(12, titel), ...Array.from({ length: n }, (_, i) => regel(i)));
  const vier = () => el('div', 'skeletrij', ...[1, 2, 3, 4].map(() => el('div', 'kaart', b(10, '50%'), b(26, '70%'), b(10, '60%'))));
  const deel = { vandaag: () => [vier(), vak(3), vak(2)], punten: () => [el('div', 'kaart skring', b(104, '104px', 'rond'), el('div', 'groei', b(16, '60%'), b(12, '80%'), b(12, '45%'))), vak(6, '0')],
    agenda: () => [el('div', 'skdagen', ...[1, 2, 3, 4, 5].map(() => b(56))), el('div', 'kaart', ...[62, 62, 40, 62, 62, 62].map(h => b(h)))], berichten: () => [vak(7, '0')], bestanden: () => [el('div', 'skeletrij', ...[1, 2, 3, 4, 5, 6].map(() => el('div', 'kaart', b(40, '40px', 'rond'), b(13, '75%'), b(10, '40%'))))] }[s] || (() => [vak(3), vak(3)]);
  const n = el('div', 'skelet vorm', ...deel()); n.setAttribute('role', 'status'); n.setAttribute('aria-label', 'Gegevens laden'); return n;
}
