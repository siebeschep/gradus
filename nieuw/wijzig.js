// Enkel wat verandert gaat naar de databank, die het samenvoegt met wat er al staat. Zo overschrijven twee tabbladen of toestellen elkaar niet.
// Een wijziging is { p: pad, w: waarde } (zetten), { p, x: true } (weghalen) of { p, erbij, weg } (een lijst met losse waarden).
// In een pad is een tekst een veld en { id } het element met dat id in een lijst.
const wObj = x => !!x && typeof x === 'object' && !Array.isArray(x), wKopie = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const wVast = x => JSON.stringify(x, (_, v) => wObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v), wGelijk = (a, b) => wVast(a ?? null) === wVast(b ?? null);
const wIds = l => l.length > 0 && l.every(x => wObj(x) && typeof x.id === 'string') && new Set(l.map(x => x.id)).size === l.length;
const wLos = l => l.every(x => typeof x === 'string' || typeof x === 'number') && new Set(l).size === l.length;
function verschil(a, b, p = []) {
  if (wGelijk(a, b) && (a === undefined) === (b === undefined)) return [];
  if (b === undefined) return [{ p, x: true }];
  if (wObj(b) && (a === undefined || wObj(a)) && (Object.keys(b).length || a)) { const uit = []; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b)])) uit.push(...verschil(a?.[k], b[k], [...p, k])); return uit; }
  if (Array.isArray(b) && (a === undefined || Array.isArray(a)) && (b.length || a)) {
    const oud = a || []; let uit = null;
    if (wIds([...b, ...oud.filter(x => !b.some(y => y?.id === x?.id))])) { uit = []; for (const x of oud) { const n = b.find(y => y.id === x.id); uit.push(...verschil(x, n, [...p, { id: x.id }])); } for (const x of b) if (!oud.some(y => y.id === x.id)) uit.push({ p: [...p, { id: x.id }], w: wKopie(x) }); }
    else if (wLos(oud) && wLos(b)) uit = [{ p, erbij: b.filter(x => !oud.includes(x)), weg: oud.filter(x => !b.includes(x)) }];
    // Speelt de volgorde een rol, dan gaat de hele lijst mee.
    if (uit) { let l = wKopie(oud); for (const o of uit) l = pasIn(l, o.p.slice(p.length), o); if (wGelijk(l, b)) return uit; }
  }
  return [{ p, w: wKopie(b) }];
}
function pasIn(d, p, o) {
  if (!p.length) {
    if (o.x) return undefined;
    if (o.erbij || o.weg) { const l = (Array.isArray(d) ? d : []).filter(v => !(o.weg || []).includes(v)); return [...l, ...(o.erbij || []).filter(v => !l.includes(v))]; }
    return wKopie(o.w);
  }
  const [k, ...rest] = p;
  if (wObj(k)) { const l = Array.isArray(d) ? [...d] : [], i = l.findIndex(x => x?.id === k.id); if (i < 0) return rest.length || o.x ? l : [...l, wKopie(o.w)]; const n = pasIn(l[i], rest, o); n === undefined ? l.splice(i, 1) : l[i] = n; return l; }
  const v = wObj(d) ? { ...d } : {}, n = pasIn(v[k], rest, o); if (n === undefined) delete v[k]; else v[k] = n; return v;
}
const pasToe = (d, ops) => ops.reduce((x, o) => pasIn(x, o.p, o), d);
// Houdt bij wat de databank heeft (server) en wat er nog onderweg is, zodat een antwoord nooit ongedaan maakt wat je net deed.
function maakWachtrij(stuur) {
  let server = {}, wacht = [], keten = Promise.resolve(), beurt = 0; const straks = () => wacht.reduce(pasToe, server);
  return {
    // Vers opgehaald, of van een ander account (dan vervalt alles wat nog onderweg was).
    zet(d, nieuw) { if (nieuw) { beurt++; wacht = []; keten = Promise.resolve(); } server = wKopie(d || {}); }, straks, bezig: () => new Set(wacht.flat().map(o => o.p[0])),
    bewaar(w) {
      const ops = verschil(Object.fromEntries(Object.keys(w).map(k => [k, straks()[k]]).filter(([, v]) => v !== undefined)), Object.fromEntries(Object.entries(w).filter(([, v]) => v !== undefined))), b = beurt;
      if (!ops.length) return Promise.resolve(); wacht.push(ops);
      const klaar = keten.then(async () => { if (b !== beurt) return; try { const d = await stuur(ops); if (b === beurt) server = d; } finally { if (b === beurt) wacht = wacht.filter(x => x !== ops); } }); keten = klaar.catch(() => {}); return klaar;
    }
  };
}
if (typeof module !== 'undefined') module.exports = { verschil, pasToe, maakWachtrij, wGelijk };
