// Systeem: hoeveel plaats er nog is bij Supabase, hoe Gradus gebruikt wordt en of alles loopt. Alles komt uit één vraag, enkel voor de beheerder.
const YSUB = { opslag: ['Opslag', 'databank'], gebruik: ['Gebruik', 'punt'], werking: ['Werking', 'vink'] };
// De grenzen van het gratis plan van Supabase.
const GRENS = { databank: 500e6, bestanden: 1e9, gebruikers: 50000 };
let sys = null, sysFout = '', sysBezig = false, sysOp = 0, sysMs = 0;
async function laadSysteem() {
  if (sysBezig) return; sysBezig = true;
  try { const t = performance.now(); sys = ok(await db.rpc('beheer_systeem')); sysMs = Math.round(performance.now() - t); sysFout = ''; } catch (e) { sysFout = e.message; }
  sysOp = Date.now(); sysBezig = false; if (plek === 'systeem' && !$('venster').open) teken();
}
const groot = b => b >= 999.5e6 ? (b / 1e9).toLocaleString('nl-BE', { maximumFractionDigits: 1 }) + ' GB' : (b / 1e6).toLocaleString('nl-BE', { maximumFractionDigits: b < 9.95e6 ? 1 : 0 }) + ' MB';
const zetD = (n, d, kl) => { n.style.setProperty('--d', Math.max(0, Math.min(1, d)) * 100 + '%'); if (kl) n.style.setProperty('--kl', kl); return n; };
const blok_ = (titel, ...i) => el('div', 'kk', el('h3', '', titel), ...i), sysKol = (a, b) => smal() ? [...a, ...b] : [el('div', 'kolg sys', el('div', 'kform', ...a), el('div', 'kform', ...b))];
function sysRij(links, titel, zin, rechts, d = null, kl) { const t = el('span', 'tk', el('b', '', titel), zin ? el('span', '', zin) : null); if (d !== null) t.append(zetD(el('span', 'bal' + (d ? '' : ' nul')), d, kl)); return el('div', 'r2', links, t, typeof rechts === 'string' ? el('strong', '', rechts) : rechts); }
// Hoe voller, hoe warmer: groen, geel vanaf 60% en koraal vanaf 85%. De zin zegt hetzelfde.
function meter(teken, titel, b, max) {
  const d = b / max, kl = d >= .85 ? 'var(--koraal)' : d >= .6 ? 'var(--geel)' : 'var(--groen)', blk = el('div', 'blk', ...Array.from({ length: 10 }, (_, i) => zetD(el('i'), d * 10 - i))); blk.setAttribute('aria-hidden', 'true');
  return kleed(el('div', 'mt', el('div', 'top', tegel(teken), el('div', '', el('b', '', titel), el('span', '', `${groot(b)} van ${groot(max)} gebruikt`))), el('div', 'groot', el('b', '', groot(Math.max(0, max - b))), el('span', '', d >= .85 ? 'vrij, bijna vol' : 'vrij')), blk), kl);
}
const volst = () => Math.max(sys.databank / GRENS.databank, sys.bestanden / GRENS.bestanden);
function bewaarKopie() {
  const d = { gradus: 'beheer', gemaakt: new Date().toISOString(), scholen: scholen.map(({ door, ...s }) => s), vakanties, examenperiodes: examens, semesters, vaknamen: vakRegels, schakelaars: schakel.filter(s => s.bereik !== 'gebruiker') }, a = el('a');
  for (const k of ['vakanties', 'examenperiodes', 'semesters', 'vaknamen']) d[k] = d[k].filter(x => x.bereik !== 'gebruiker');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = `gradus-beheer-${vandaagS()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Back-up gedownload.');
}
async function ruimLogboek(k) {
  if (!await bevestig('Logboek opruimen?', 'Wat ouder is dan 7 dagen verdwijnt voorgoed. Het gaat enkel over automatische taken, niet over leerlingen.', 'Ruim op')) return;
  bezig(k, async () => { try { const vrij = ok(await db.rpc('beheer_ruim_logboek')); await laadSysteem(); toast(`${groot(Number(vrij) || 0)} vrijgemaakt.`); } catch (e) { mis(e); } });
}
function opslagDeel() {
  const s = sys, rest = Math.max(0, s.databank - s.logboek - s.items - s.meldingen), deel_ = b => b / s.databank, wie_ = s.per_wie.filter(x => x.b > 0), gem = wie_.length ? wie_.reduce((n, x) => n + x.b, 0) / wie_.length : 0, past = gem ? Math.floor(Math.max(0, GRENS.bestanden - s.bestanden) / gem) : 0, top = wie_[0]?.b || 1;
  const plaats = [el('div', 'twk', meter('databank', 'Databank', s.databank, GRENS.databank), meter('bestand', 'Bestanden', s.bestanden, GRENS.bestanden))];
  return [...plaats, ...sysKol([
    blok_('Wat neemt plaats in?', sysRij(tegel('klok'), 'Logboek', 'Van de automatische taken', groot(s.logboek), deel_(s.logboek), 'var(--kkoraal)'), sysRij(tegel('punt'), 'Punten, agenda en taken', `${s.items_n.toLocaleString('nl-BE')} stuks`, groot(s.items), deel_(s.items)), sysRij(tegel('bel'), 'Meldingen', '', groot(s.meldingen), deel_(s.meldingen)), sysRij(tegel('regel'), 'Al de rest', 'Ook van Supabase zelf', groot(rest), deel_(rest)),
      s.logboek_oud > 1e6 ? knop('kn', e => ruimLogboek(e.currentTarget), `Ruim ${groot(s.logboek_oud)} op`) : el('p', 'uitleg', 'Er valt nu niets op te ruimen.'))
  ], [
    gem ? blok_('Nog plaats voor', sysRij(tegel('groep', 'var(--geel)', '#16181D'), `Ongeveer ${tel(past, 'leerling', 'leerlingen')}`, `Met schoolbestanden. Gemiddeld is dat ${groot(gem)} per leerling.`)) : null,
    blok_('Meeste bestanden', ...(wie_.length ? wie_.slice(0, 5).map(x => { const g = wieIs(x.id); return sysRij(persoonTegel(g || { id: x.id }), naamVan(g), tel(x.n, 'bestand', 'bestanden'), groot(x.b), x.b / top, 'var(--kgeel)'); }) : [el('p', 'uitleg', 'Nog niemand heeft schoolbestanden opgehaald.')])),
    blok_('Back-up', el('p', 'uitleg', 'Je scholen, kalender, vaknamen en functies in één bestand. Zonder gegevens van leerlingen.'), knop('kn s', bewaarKopie, 'Download back-up'))
  ].filter(Boolean))];
}
function gebruikDeel() {
  const s = sys, op = Object.entries(s.open).map(([id, t]) => [id, new Date(t)]), vd = new Date().setHours(0, 0, 0, 0), sinds = t => op.filter(x => x[1] >= t).length, nu = sinds(vd), n = Math.max(1, s.leerlingen);
  const dagen = Array.from({ length: 14 }, (_, i) => { const d = new Date(vd); d.setDate(d.getDate() - 13 + i); const k = d.toLocaleDateString('sv-SE'); return [d, i === 13 ? Math.max(nu, s.dagen[k] || 0) : s.dagen[k]]; }), hoog = Math.max(1, ...dagen.map(x => x[1] || 0)), geteld = dagen.filter(x => x[1] !== undefined).length;
  const sta = el('div', 'sta', ...dagen.map(([d, a], i) => { const b = el('i'); b.style.height = (a || 0) / hoog * 76 + '%'; return el('div', i === 13 ? 'nu' : a === undefined ? 'leeg_' : '', a === undefined ? '' : String(a), b, String(d.getDate())); })); sta.setAttribute('role', 'img'); sta.setAttribute('aria-label', 'Actief per dag: ' + dagen.filter(x => x[1] !== undefined).map(([d, a]) => `${dagKort(d.toLocaleDateString('sv-SE'))} ${a}`).join(', '));
  const weg = echt().filter(g => !g.beheerder && !g.geblokkeerd).map(g => [g, s.open[g.id] ? new Date(s.open[g.id]) : null]).filter(([, t]) => t && t < Date.now() - 7 * 864e5).sort((a, b) => b[1] - a[1]), g = s.gebruik, r = (i, t, a) => sysRij(tegel(i), t, '', `${a} van ${s.leerlingen}`, a / n);
  return [el('div', 'cijf', ...[[nu, 'vandaag'], [sinds(Date.now() - 7 * 864e5), 'week'], [sinds(Date.now() - 30 * 864e5), 'maand'], [s.leerlingen, 'accounts']].map(([a, t]) => el('div', '', el('b', '', a), el('span', '', t)))),
    ...sysKol([blok_('Actief per dag', sta, geteld < 14 ? el('p', 'uitleg', 'Gradus telt dit sinds kort. Elke dag komt er een balk bij.') : null),
      blok_('Al even niet geweest', ...(weg.length ? weg.slice(0, 6).map(([p, t]) => sysRij(persoonTegel(p), naamVan(p), geleden(t), knop('kn s k', () => naarBericht(p.id), 'Stuur bericht'))) : [el('p', 'uitleg', 'Iedereen was er de voorbije week.')]))],
    [blok_('Wat gebruiken ze?', ...[['bel', 'Meldingen', g.push], ['link', 'Smartschool gekoppeld', g.gekoppeld], ['praat', 'Berichten', g.chat], ['klok', 'Focus', g.focus], ['tas', 'Boekentas', g.boekentas], ['potlood', 'Notities', g.notities]].sort((a, b) => b[2] - a[2]).map(x => r(...x)), el('p', 'uitleg', 'Je ziet enkel aantallen, niet wie wat gebruikt.'))])];
}
const TAAKNAAM = { 'gradus-meldingen': ['bel', 'Meldingen versturen', 'Elke minuut', 5], 'gradus-opruimen': ['prul', 'Opruimen', 'Elke 10 minuten', 30], 'gradus-actief': ['punt', 'Actieve leerlingen tellen', 'Elke 10 minuten', 30] };
// Wat hapert: [titel, zin].
function sysMis() {
  const l = []; if (!sys) return l;
  for (const t of sys.taken) { const [, naam, , marge] = TAAKNAAM[t.naam] || ['klok', t.naam, '', 60]; if (t.naam === 'gradus-actief' && !t.laatst) continue; if (!t.aan || !t.goed || !t.laatst || new Date(t.laatst) < Date.now() - marge * 6e4) l.push([naam + ' hapert', t.laatst ? `Laatst ${geleden(t.laatst)}` : 'Liep vandaag nog niet']); }
  if (sys.push.wachten) l.push([`${tel(sys.push.wachten, 'melding wacht', 'meldingen wachten')}`, 'Al langer dan 5 minuten']);
  if (volst() >= .85) l.push(['De opslag is bijna vol', 'Kijk bij Opslag']); return l;
}
function werkingDeel() {
  const s = sys, goed = (w = 'Werkt') => lab(w, 'var(--groen)', '#16181D'), stil = w => lab(w, 'var(--geel)', '#16181D'), mis_ = sysMis(), T = (i, k = 'var(--groen)') => tegel(i, k, '#16181D');
  const taken_ = s.taken.map(t => { const [i, naam, ritme] = TAAKNAAM[t.naam] || ['klok', t.naam, t.schema], hapert = mis_.some(m => m[0] === naam + ' hapert'); return sysRij(T(i, hapert ? 'var(--koraal)' : undefined), naam, `${ritme}, ${t.laatst ? 'laatst ' + geleden(t.laatst).replace(/^nu$/, 'net') : 'begint zo'}`, hapert ? lab('Hapert', 'var(--koraal)', '#16181D') : goed()); });
  const kop = s.koppelingen.map(k => ({ ...k, g: wieIs(k.id) })).filter(k => k.g).sort((a, b) => new Date(b.laatst || 0) - new Date(a.laatst || 0)), link = (i, t, z, u) => rij(tegel(i), t, z, pijl(), () => window.open(u, '_blank', 'noopener'));
  return [...mis_.map(([t, z]) => kleed(el('div', 'wk', rij(tegel('alarm'), t, z)), 'var(--koraal)')),
    ...sysKol([blok_('Automatisch', ...taken_, sysRij(T('databank'), 'Databank', `Antwoordt in ${sysMs} ms`, sysMs > 2500 ? stil('Traag') : goed()), sysRij(T('opnieuw'), 'Beheer-app', `Versie ${VERSIE.slice(0, 7)}`, $('update').hidden ? goed('Nieuwste') : stil('Oud'))),
      blok_('Meldingen', el('div', 'cijf drie', ...[[s.push.week, 'deze week'], [s.push.wachten, 'wachten'], [s.push.toestellen, 'toestellen']].map(([a, t]) => el('div', '', el('b', '', a), el('span', '', t)))))],
    [blok_('Smartschool', ...(kop.length ? kop.slice(0, 8).map(k => { const oud = !k.laatst || new Date(k.laatst) < Date.now() - 7 * 864e5; return sysRij(persoonTegel(k.g), naamVan(k.g), k.laatst ? `Laatst ${geleden(k.laatst).replace(/^nu$/, 'net')}` : 'Nog niets opgehaald', oud ? stil('Stil') : goed()); }) : [el('p', 'uitleg', 'Nog niemand is gekoppeld.')]), s.fout ? sysRij(T('bestand', 'var(--geel)'), tel(s.fout, 'bestand', 'bestanden') + ' niet opgehaald', 'Ga met de leerling na of het nog op Smartschool staat.', null) : null),
      blok_('Supabase zelf', sysRij(tegel('groep'), 'Actieve gebruikers', `${Object.values(s.open).filter(t => new Date(t) > Date.now() - 30 * 864e5).length} van ${GRENS.gebruikers.toLocaleString('nl-BE')} deze maand`, null), link('grafiek', 'Dataverkeer', 'Dat toont enkel Supabase', 'https://supabase.com/dashboard/org/_/usage'))])];
}
function systeemScherm() {
  if (!sysBezig && Date.now() - sysOp > 60000) laadSysteem();
  const w = sub.systeem, k = { titel: YSUB[w][0], seg: YSUB, rechts: [rondKnop('opnieuw', 'Vernieuw', e => { const s = e.currentTarget.querySelector('svg'); if (!rustig()) s.animate([{ transform: 'none' }, { transform: 'rotate(1turn)' }], { duration: 600, easing: 'ease-in-out' }); laadSysteem(); })] };
  if (!sys) return { ...k, sub: sysFout ? 'Niet gelukt' : 'Even laden', inhoud: sysFout ? [leeg('alarm', 'Dit kon niet laden', sysFout)] : [el('div', 'skel'), el('div', 'skel'), el('div', 'skel')] };
  const m = sysMis(), zin = { opslag: volst() >= .85 ? 'Bijna vol' : volst() >= .6 ? 'Hou het in het oog' : 'Ruim genoeg plaats', gebruik: 'De voorbije 14 dagen', werking: m.length ? `${tel(m.length, 'ding hapert', 'dingen haperen')}` : 'Alles werkt' }[w];
  return { ...k, sub: zin, inhoud: { opslag: opslagDeel, gebruik: gebruikDeel, werking: werkingDeel }[w]() };
}
SCHERM.systeem = systeemScherm;
