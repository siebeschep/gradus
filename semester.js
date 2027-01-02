// In welk semester en schooljaar valt een dag? Gebruikt door de app en door de meldingen op de server.
var semesters = []; // begin van semester 1 en 2, door de beheerder (per school, niveau of iedereen)
// Welke semesterdata gelden voor mij op dag d? Jezelf > school > niveau > iedereen. Zonder data: februari t.e.m. augustus = semester 2.
const jaarLater = s => (Number(s.slice(0, 4)) + 1) + s.slice(4);
const schuifJaar = (r, d) => { while (d >= jaarLater(r.start1)) r = { ...r, start1: jaarLater(r.start1), start2: jaarLater(r.start2), geschat: true }; return r; };
// Staan er twee regels voor hetzelfde schooljaar, dan telt wat het laatst ingevoerd is.
const nieuwsteRegel = (a, b) => b.start1.localeCompare(a.start1) || (Number(b.id) || 0) - (Number(a.id) || 0);
function semesterRegel(d, metEigen = true, wie_ = inst) {
  const geldt = r => r.start1 <= d && d < jaarLater(r.start1);
  if (metEigen && inst?.sem1 && inst?.sem2 && geldt({ start1: inst.sem1 })) return { start1: inst.sem1, start2: inst.sem2, bron: 'zelf' };
  const wieen = [r => r.bereik === 'school' && r.doel === wie_?.school, r => r.bereik === 'niveau' && r.doel === (wie_?.niveau || 'secundair'), r => r.bereik === 'iedereen'];
  for (const wie of wieen) {
    const c = semesters.filter(r => wie(r) && geldt(r)).sort(nieuwsteRegel)[0];
    if (c) return { ...c, bron: c.bereik };
  }
  // Nog geen datums voor dit schooljaar: dezelfde dag en maand als de laatste keer. De beheerapp herinnert eraan.
  if (metEigen && inst?.sem1 && inst?.sem2 && inst.sem1 <= d) return schuifJaar({ start1: inst.sem1, start2: inst.sem2, bron: 'zelf' }, d);
  for (const wie of wieen) { const c = semesters.filter(r => wie(r) && r.start1 <= d).sort(nieuwsteRegel)[0]; if (c) return schuifJaar({ ...c, bron: c.bereik }, d); }
  return null;
}
function semesterOp(d) {
  const r = semesterRegel(d);
  if (r) return d >= r.start2 ? 2 : 1;
  const m = Number(d.slice(5, 7));
  return m >= 2 && m <= 8 ? 2 : 1;
}
// Het schooljaar loopt van 1 september, of vroeger als semester 1 vroeger begint, tot hetzelfde moment een jaar later. Punten van een ander jaar tellen nergens mee.
function schooljaarVan(d) {
  const r = semesterRegel(d); if (!r) return Number(d.slice(0, 4)) - (d.slice(5) < '09-01' ? 1 : 0) + '-09-01';
  let v = r.start1.slice(5) < '09-01' ? r.start1 : r.start1.slice(0, 4) + '-09-01'; while (d >= jaarLater(v)) v = jaarLater(v); return v;
}
function vanSchooljaar(l, d = dagSleutel(new Date())) { const v = schooljaarVan(d), t = jaarLater(v); return l.filter(p => { const x = String(p.datum || '').slice(0, 10); return !x || x >= v && x < t; }); }
