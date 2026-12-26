// Vakanties en vrije dagen, zoals in Krijt: dan is er geen les.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.
var vakanties = []; // door de beheerder ingevoerd
var examenperiodesBeheer = []; // door de beheerder ingevoerd
async function laadVakanties() {
  const [r, s, x] = await Promise.all([db.from('vakanties').select('id,naam,van,tot,bereik,doel').order('van'), db.from('semesters').select('id,start1,start2,bereik,doel').order('start1'), db.from('examenperiodes').select('id,naam,van,tot,bereik,doel').order('van')]);
  if (!r.error && Array.isArray(r.data)) vakanties = r.data;
  if (!s.error && Array.isArray(s.data)) semesters = s.data;
  if (!x.error && Array.isArray(x.data)) examenperiodesBeheer = x.data;
}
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
