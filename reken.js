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
if (typeof module !== 'undefined') module.exports = { leesScore, isProefwerk, percent, berekenVak };
