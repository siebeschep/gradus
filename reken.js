function leesScore(tekst) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*$/.exec(tekst || '');
  if (!m) return null;
  const s = Number(m[1].replace(',', '.')), max = Number(m[2].replace(',', '.'));
  return max > 0 ? { s, max } : null;
}
const isProefwerk = o => /^(pw|ex|proefwerk|examen)/i.test(o.replace(/\./g, '').trim());
function percent(lijst) {
  let s = 0, max = 0;
  for (const p of lijst) { const x = leesScore(p.score); if (x) { s += x.s; max += x.max; } }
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
  const maand = Number((p.datum || '').slice(5, 7));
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
if (typeof module !== 'undefined') module.exports = { leesScore, isProefwerk, percent, berekenVak, semesterVan, isPWpunt, vakTotaal };
