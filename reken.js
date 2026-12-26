function leesScore(tekst) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*$/.exec(tekst || '');
  if (!m) return null;
  const s = Number(m[1].replace(',', '.')), max = Number(m[2].replace(',', '.'));
  return max > 0 ? { s, max } : null;
}
// Enkel het volledige woord: "Extra oefening" en "Experiment" zijn dagelijks werk.
const isProefwerk = o => /^(pw|ex|proefwerk(en)?|examens?)(?![\p{L}\d])/iu.test(o.replace(/\./g, '').trim());
// Formatief (of diagnostisch) telt niet mee. 'ja'/'nee' is zelf gekozen; anders telt wat in titel of beschrijving staat.
const herkendFormatief = p => /formati(ef|eve)|diagnosti(sch|sche)/i.test([p.titel, p.beschrijving, p.feedback].join(' '));
const isFormatief = p => p.formatief === 'ja' || p.formatief !== 'nee' && herkendFormatief(p);
function percent(lijst) {
  let s = 0, max = 0;
  for (const p of lijst) { const x = !isFormatief(p) && leesScore(p.score); if (x) { s += x.s; max += x.max; } }
  return max ? (s / max) * 100 : null;
}
function berekenVak(lijst, aandeelDW, isPW = o => isProefwerk(o)) {
  const dw = percent(lijst.filter(p => !isPW(p.onderdeel)));
  const pw = percent(lijst.filter(p => isPW(p.onderdeel)));
  const k = aandeelDW / 100;
  const totaal = dw === null ? pw : pw === null ? dw : dw * k + pw * (1 - k);
  return { dw, pw, totaal };
}
// Zoals in Krijt: semester uit de naam van de periode (anders uit de datum: vanaf februari is het semester 2).
function semesterVan(p) {
  const m = /(?:\bS|semester\s*)([12])\b/i.exec(p.periode || '');
  if (m) return Number(m[1]);
  const datum = (p.datum || '').slice(0, 10);
  if (typeof semesterOp === 'function' && /^\d{4}-\d\d-\d\d$/.test(datum)) return semesterOp(datum);
  const maand = Number(datum.slice(5, 7));
  return maand >= 2 && maand <= 8 ? 2 : 1;
}
// Proefwerk: staat bij het onderdeel of in de naam van de periode. "DW" wint altijd.
const isPWpunt = p => !/^\s*d\.?w/i.test(p.onderdeel || '') && (isProefwerk(p.onderdeel || '') || /proefwerk|examen|\bpw\b/i.test(p.periode || ''));
// Vaktotaal: per semester 40% DW + 60% PW; over het hele jaar het gemiddelde van de semesters.
function vakTotaal(lijst, aandeelDW) {
  const gemerkt = lijst.map(p => ({ ...p, onderdeel: isPWpunt(p) ? 'PW' : 'DW' }));
  const delen = [1, 2].map(n => berekenVak(gemerkt.filter(p => semesterVan(p) === n), aandeelDW).totaal).filter(t => t !== null);
  const alles = berekenVak(gemerkt, aandeelDW);
  return { dw: alles.dw, pw: alles.pw, totaal: delen.length ? delen.reduce((a, b) => a + b, 0) / delen.length : null };
}
// Het vaktotaal na elke datum met een punt: zo zie je hoe het evolueerde.
const verloop = (lijst, bereken) => [...new Set(lijst.map(p => p.datum || ''))].sort()
  .map(datum => ({ datum, totaal: bereken(lijst.filter(p => (p.datum || '') <= datum)) })).filter(x => x.totaal !== null);
// Hoeveel moet je op een volgende toets halen? Het totaal stijgt recht evenredig met die ene score.
function nodigVoor(lijst, aandeelDW, toets, doel) {
  const met = x => vakTotaal([...lijst, { ...toets, score: `${x}/${toets.max}` }], aandeelDW).totaal;
  const laag = met(0), hoog = met(toets.max);
  if (laag >= doel - 1e-9) return { status: 'zeker', laag, hoog };
  if (hoog < doel - 1e-9) return { status: 'onhaalbaar', laag, hoog };
  // Naar boven afgerond op een half punt.
  return { status: 'nodig', nodig: Math.min(toets.max, Math.ceil(toets.max * (doel - laag) / (hoog - laag) * 2 - 1e-6) / 2), laag, hoog };
}
// 'tekort' onder de helft, 'onder' onder je doel, anders niets.
const alarm = (waarde, half, doel) => waarde === null || waarde === undefined ? '' : waarde < half - 1e-9 ? 'tekort' : doel && waarde < doel - 1e-9 ? 'onder' : '';
// Een percentage om te tonen. Springt afronden over 50 of over je doel, dan staat er één cijfer na de komma: 49,6 blijft 49,6 en wordt geen 50.
function rondVeilig(x, doel, cijfers = 0) {
  const grenzen = [50, doel].filter(g => typeof g === 'number' && Number.isFinite(g)); if (grenzen.some(g => Math.abs(x - g) < 1e-9)) return Math.round(x * 10) / 10;
  const over = w => grenzen.some(g => x < g !== w < g); let w = cijfers ? Math.round(x * 10) / 10 : Math.round(x); if (over(w)) w = Math.round(x * 10) / 10; if (over(w)) w = (x < w ? Math.floor(x * 10) : Math.ceil(x * 10)) / 10; return w;
}
// Streak: aaneengesloten actieve dagen. Per week (ma-zo) mag je één dag overslaan; vandaag telt nog niet als gemist.
function streak(dagen, vandaag) {
  const d = new Date(vandaag + 'T12:00:00Z'), vrij = new Set();
  let n = 0;
  for (let i = 0; i < 3000; i++, d.setUTCDate(d.getUTCDate() - 1)) {
    if (dagen.has(d.toISOString().slice(0, 10))) { n++; continue; }
    if (i === 0) continue;
    const maandag = new Date(d); maandag.setUTCDate(maandag.getUTCDate() - (maandag.getUTCDay() + 6) % 7);
    const week = maandag.toISOString().slice(0, 10);
    if (vrij.has(week)) break;
    vrij.add(week);
  }
  return n;
}
// Hoger onderwijs: punten op 20, gewogen met studiepunten. Een 2e zit vervangt de 1e.
const op20 = x => { if (x === '' || x === null || x === undefined) return null; const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) && n >= 0 && n <= 20 ? n : null; };
function hogerVak(v) {
  const zit1 = op20(v.zit1), zit2 = op20(v.zit2), punt = zit2 ?? zit1;
  const status = punt === null ? 'open' : punt >= 10 ? 'geslaagd' : v.tolereerd ? 'getolereerd' : zit2 === null ? 'tweedezit' : 'nietgeslaagd';
  return { zit1, zit2, punt, sp: Number(v.sp) || 0, status, behaald: status === 'geslaagd' || status === 'getolereerd' };
}
function hogerOverzicht(lijst) {
  const alle = lijst.map(hogerVak), met = alle.filter(v => v.punt !== null && v.sp > 0);
  const som = (l, f) => l.reduce((a, v) => a + f(v), 0), spPunt = som(met, v => v.sp);
  return {
    gemiddelde: spPunt ? som(met, v => v.punt * v.sp) / spPunt : null,
    spTotaal: som(alle, v => v.sp), spBehaald: som(alle.filter(v => v.behaald), v => v.sp),
    rendement: spPunt ? som(met.filter(v => v.behaald), v => v.sp) / spPunt * 100 : null,
    tweedeZit: alle.filter(v => v.status === 'tweedezit').length
  };
}
if (typeof module !== 'undefined') module.exports = { rondVeilig, leesScore, isProefwerk, percent, berekenVak, semesterVan, isPWpunt, vakTotaal, verloop, nodigVoor, alarm, streak, hogerVak, hogerOverzicht };
