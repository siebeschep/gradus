// Vakanties en vrije dagen, zoals in Krijt: dan is er geen les.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.
var vakanties = []; // door de beheerder ingevoerd
var examenperiodesBeheer = []; // door de beheerder ingevoerd
var semesters = []; // begin van semester 1 en 2, door de beheerder (per school, niveau of iedereen)
async function laadVakanties() {
  const [r, s, x] = await Promise.all([db.from('vakanties').select('id,naam,van,tot,bereik,doel').order('van'), db.from('semesters').select('id,start1,start2,bereik,doel').order('start1'), db.from('examenperiodes').select('id,naam,van,tot,bereik,doel').order('van')]);
  if (!r.error && Array.isArray(r.data)) vakanties = r.data;
  if (!s.error && Array.isArray(s.data)) semesters = s.data;
  if (!x.error && Array.isArray(x.data)) examenperiodesBeheer = x.data;
}
// Welke semesterdata gelden voor mij op dag d? Jezelf > school > niveau > iedereen. Zonder data: februari t.e.m. augustus = semester 2.
const jaarLater = s => (Number(s.slice(0, 4)) + 1) + s.slice(4);
const schuifJaar = (r, d) => { while (d >= jaarLater(r.start1)) r = { ...r, start1: jaarLater(r.start1), start2: jaarLater(r.start2), geschat: true }; return r; };
function semesterRegel(d, metEigen = true, wie_ = inst) {
  const geldt = r => r.start1 <= d && d < jaarLater(r.start1);
  if (metEigen && inst?.sem1 && inst?.sem2 && geldt({ start1: inst.sem1 })) return { start1: inst.sem1, start2: inst.sem2, bron: 'zelf' };
  const wieen = [r => r.bereik === 'school' && r.doel === wie_?.school, r => r.bereik === 'niveau' && r.doel === (wie_?.niveau || 'secundair'), r => r.bereik === 'iedereen'];
  for (const wie of wieen) {
    const c = semesters.filter(r => wie(r) && geldt(r)).sort((a, b) => b.start1.localeCompare(a.start1))[0];
    if (c) return { ...c, bron: c.bereik };
  }
  // Nog geen datums voor dit schooljaar: dezelfde dag en maand als de laatste keer. De beheerapp herinnert eraan.
  if (metEigen && inst?.sem1 && inst?.sem2 && inst.sem1 <= d) return schuifJaar({ start1: inst.sem1, start2: inst.sem2, bron: 'zelf' }, d);
  for (const wie of wieen) { const c = semesters.filter(r => wie(r) && r.start1 <= d).sort((a, b) => b.start1.localeCompare(a.start1))[0]; if (c) return schuifJaar({ ...c, bron: c.bereik }, d); }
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
const jaarPunten = () => perTik('jp', () => vanSchooljaar(lijst('punt'))).slice();
const voorMij = v => v.bereik === 'iedereen' || (v.bereik === 'niveau' && v.doel === (inst.niveau || 'secundair')) || (v.bereik === 'school' && v.doel === inst.school);
// Uit Smartschool (lesvrije dag) of zelf toegevoegd.
const isVrijItem = e => e.soort === 'andere' && (e.pe === 'planned-lesson-free-days' || /^vrije dag$/i.test(e.type || ''));

// Alle vrije periodes, van Smartschool, de beheerder en jezelf. "uren" enkel bij een halve vrije dag.
const vrijPeriodes = alle => alle ? vrijPeriodesVers(alle) : perTik('vp', () => vrijPeriodesVers()).slice();
function vrijPeriodesVers(alle = agenda()) {
  if (inst.demo) return []; // een demo toont altijd een gewone schooldag
  const uit = alle.filter(isVrijItem).map(e => ({ naam: e.naam || 'Vrije dag', van: tijdVan(e).sleutel, tot: dagSleutel(laatsteDag(e)), item: e,
    uren: !e.heleDag && e.tot && +laatsteDag(e) === +dag0(e.van) ? [minuten(e.van), minuten(e.tot)] : null }));
  for (const v of vakanties.filter(voorMij)) if (!uit.some(p => !p.uren && p.van <= v.van && p.tot >= v.tot)) uit.push({ naam: v.naam, van: v.van, tot: v.tot, uren: null });
  return uit.sort((a, b) => a.van.localeCompare(b.van));
}
// De hele dag vrij?
const vrijOp = (d, periodes = vrijPeriodes()) => { const k = dagSleutel(d); return periodes.find(p => !p.uren && p.van <= k && k <= p.tot) || null; };
// Lessen, en taken uit Smartschool, vallen weg op een vrije dag. Wat je zelf toevoegde, blijft.
function valtWeg(e, periodes) {
  if (e.groepTaak || (e.soort !== 'les' && !(e.soort === 'taak' && e.rij?.bron))) return false;
  const d = tijdVan(e).sleutel;
  return periodes.some(p => d >= p.van && d <= p.tot && (!p.uren || (!!e.tot && minuten(e.tot) > p.uren[0] && minuten(e.van) < p.uren[1])));
}

// ---------- blok op het Vandaag-scherm ----------
