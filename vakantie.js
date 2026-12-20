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
function semesterRegel(d, metEigen = true, wie_ = inst) {
  const geldt = r => r.start1 <= d && d < jaarLater(r.start1);
  if (metEigen && inst?.sem1 && inst?.sem2 && geldt({ start1: inst.sem1 })) return { start1: inst.sem1, start2: inst.sem2, bron: 'zelf' };
  for (const wie of [r => r.bereik === 'school' && r.doel === wie_?.school, r => r.bereik === 'niveau' && r.doel === (wie_?.niveau || 'secundair'), r => r.bereik === 'iedereen']) {
    const c = semesters.filter(r => wie(r) && geldt(r)).sort((a, b) => b.start1.localeCompare(a.start1))[0];
    if (c) return { ...c, bron: c.bereik };
  }
  return null;
}
function semesterOp(d) {
  const r = semesterRegel(d);
  if (r) return d >= r.start2 ? 2 : 1;
  const m = Number(d.slice(5, 7));
  return m >= 2 && m <= 8 ? 2 : 1;
}
const voorMij = v => v.bereik === 'iedereen' || (v.bereik === 'niveau' && v.doel === (inst.niveau || 'secundair')) || (v.bereik === 'school' && v.doel === inst.school);
// Uit Smartschool (lesvrije dag) of zelf toegevoegd.
const isVrijItem = e => e.soort === 'andere' && (e.pe === 'planned-lesson-free-days' || /^vrije dag$/i.test(e.type || ''));

// Alle vrije periodes, van Smartschool, de beheerder en jezelf. "uren" enkel bij een halve vrije dag.
function vrijPeriodes(alle = agenda()) {
  const uit = alle.filter(isVrijItem).map(e => ({ naam: e.naam || 'Vrije dag', van: dagSleutel(dag0(e.van)), tot: dagSleutel(laatsteDag(e)), item: e,
    uren: !e.heleDag && e.tot && +laatsteDag(e) === +dag0(e.van) ? [minuten(e.van), minuten(e.tot)] : null }));
  for (const v of vakanties.filter(voorMij)) if (!uit.some(p => !p.uren && p.van <= v.van && p.tot >= v.tot)) uit.push({ naam: v.naam, van: v.van, tot: v.tot, uren: null });
  return uit.sort((a, b) => a.van.localeCompare(b.van));
}
// De hele dag vrij?
const vrijOp = (d, periodes = vrijPeriodes()) => { const k = dagSleutel(d); return periodes.find(p => !p.uren && p.van <= k && k <= p.tot) || null; };
// Lessen, en taken uit Smartschool, vallen weg op een vrije dag. Wat je zelf toevoegde, blijft.
function valtWeg(e, periodes) {
  if (e.groepTaak || (e.soort !== 'les' && !(e.soort === 'taak' && e.rij?.bron))) return false;
  const d = dagSleutel(dag0(e.van));
  return periodes.some(p => d >= p.van && d <= p.tot && (!p.uren || (!!e.tot && minuten(e.tot) > p.uren[0] && minuten(e.van) < p.uren[1])));
}
const vrijePil = p => p.item ? knop('vakpil', () => detailItem(p.item), p.naam) : el('span', 'vakpil', p.naam);

// ---------- blok op het Vandaag-scherm ----------
function vakantieKaart() {
  const periodes = vrijPeriodes().filter(p => !p.uren), vandaag = dag0(new Date()), k = dagSleutel(vandaag);
  const nu = vrijOp(vandaag, periodes), dagen = d => Math.round((dag0(d + 'T00:00') - vandaag) / 864e5);
  const p = nu || periodes.find(x => x.van > k);
  if (!p) return null;
  const n = nu ? dagen(p.tot) : dagen(p.van);
  const bereik = p.van === p.tot ? volDatum(p.van + 'T00:00') : `${volDatum(p.van + 'T00:00')} t.e.m. ${volDatum(p.tot + 'T00:00')}`;
  const rij = el('div', 'examenregel',
    el('div', 'examentel', el('b', '', nu && !n ? '!' : String(n)), el('span', '', nu ? (n ? `${n === 1 ? 'dag' : 'dagen'} nog` : 'vandaag') : n === 1 ? 'dag' : 'dagen')),
    el('div', 'groei', el('b', '', p.naam), el('small', 'mut', bereik), nu ? el('small', '', 'Geen lessen. Geniet ervan.') : null));
  return kaart(nu ? 'Vakantie' : 'Volgende vakantie', p.item ? klikbaar(rij, () => detailItem(p.item)) : rij);
}
