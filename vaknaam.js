// Andere namen voor vakken, ingesteld door de beheerder. Gebruikt door de app én door beheer.
// Een regel geldt voor alles met die naam: oud, nieuw en wat Smartschool later nog stuurt.
// "STEMwetenschappen+" en "STEM-wetenschappen + (2)" zijn hetzelfde vak: spaties, streepjes en (2) tellen niet mee.
const vakAchter = t => String(t || '').match(/\s*\(\d+\)\s*$/)?.[0] || '';
const vakSleutel = t => { const s = String(t || ''), k = s.slice(0, s.length - vakAchter(s).length).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+]/g, ''); return k || s.trim().toLowerCase(); };
const vakKaal = n => String(n || '').slice(0, String(n || '').length - vakAchter(n).length).trim().replace(/^[{|[\s]+(?=\S)|[}|\]\s]+$/g, '').replace(/\s*\+\s*en\s+/i, ' en '); // "Chemie + en labo (3)" wordt "Chemie en labo"
// Deze leerling > school > niveau > iedereen.
function vakRegel(regels, naam, wie) {
  if (!regels.length || !naam) return null;
  const s = vakSleutel(naam), l = regels.filter(r => r.sleutel === s);
  return l.find(r => r.bereik === 'gebruiker' && r.doel === wie.id) || l.find(r => r.bereik === 'school' && r.doel === wie.school) || l.find(r => r.bereik === 'niveau' && r.doel === (wie.niveau || 'secundair')) || l.find(r => r.bereik === 'iedereen') || null;
}
const vakNieuw = (regels, naam, wie) => { const r = vakRegel(regels, naam, wie); return r ? r.naar + vakAchter(naam) : naam; };
// Past de naam aan in een item, behalve als die op dat ene item met de hand gekozen is.
function vakInItem(regels, soort, r, w, wie) {
  const veld = soort === 'vak' ? 'naam' : ['agenda', 'punt'].includes(soort) ? 'vak' : null;
  if (!veld || !regels.length || !w[veld] || r.bron && r.eigen?.[veld] !== undefined) return w;
  const n = vakNieuw(regels, w[veld], wie);
  return n === w[veld] ? w : { ...w, [veld]: n };
}
// Bewaart een regel. Terug naar de naam van Smartschool = de regel weg.
async function bewaarVakRegel(db_, van, naar, bereik, doel, id) {
  const klaar = ({ error }) => { if (error) throw new Error(error.message); };
  const kaal = t => t.slice(0, t.length - vakAchter(t).length).trim(), rij = { van: kaal(van), sleutel: vakSleutel(van), naar: kaal(naar), bereik, doel: doel || '' };
  if (!rij.naar) throw new Error('Vul een naam in.');
  if (id) klaar(await db_.from('vaknamen').delete().eq('id', id));
  if (rij.naar === rij.van) return klaar(await db_.from('vaknamen').delete().eq('sleutel', rij.sleutel).eq('bereik', bereik).eq('doel', rij.doel));
  klaar(await db_.from('vaknamen').upsert(rij, { onConflict: 'sleutel,bereik,doel' }));
}
// Keuze onder het veld "Vak": overal of enkel hier, en voor wie. Verschijnt pas als je de naam verandert.
// zelf = dit ene item kreeg al eerder een andere naam: dan staat de keuze er meteen, op "Enkel dit item".
function vakKeuze(invoer, oudeNaam, aantal, metSchool, zelf) {
  const maak = (naam, opties) => { const s = document.createElement('select'); for (const [w, t] of opties) s.append(new Option(t, w)); return [Object.assign(document.createElement('label'), { textContent: naam }), s]; };
  const [l1, waar] = maak('Waar aanpassen?', [['overal', 'Overal met deze naam, ook later'], ['hier', 'Enkel dit item']]), [l2, wie] = maak('Voor wie?', [['gebruiker', 'Enkel deze leerling'], ...(metSchool ? [['school', 'Iedereen op deze school']] : []), ['iedereen', 'Iedereen in Gradus']]);
  if (zelf) waar.value = 'hier';
  l1.append(waar); l2.append(wie);
  const uitleg = Object.assign(document.createElement('p'), { className: 'mut' }), vak = Object.assign(document.createElement('div'), { className: 'vakkeuze' }); vak.append(l1, l2, uitleg);
  const begin = invoer.value, zet = () => { vak.hidden = !zelf && invoer.value.trim() === begin.trim() || !invoer.value.trim(); l2.hidden = waar.value === 'hier'; uitleg.textContent = waar.value === 'hier' ? 'Andere lessen en punten met deze naam blijven zoals ze zijn.' : `Geldt voor alles met de naam "${oudeNaam.slice(0, oudeNaam.length - vakAchter(oudeNaam).length)}" (nu ${aantal} bij deze leerling) en voor wat er nog bijkomt.`; };
  invoer.addEventListener('input', zet); waar.addEventListener('change', zet); zet();
  return { vak, overal: () => !vak.hidden && waar.value === 'overal', bereik: () => wie.value };
}
