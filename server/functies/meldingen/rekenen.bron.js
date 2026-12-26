// Maakt de tekst van een melding over een nieuw punt, met exact de berekening van de app. bouw.mjs plakt reken.js, vaknaam.js, semester.js en
// punteffect.js hiervoor en maakt er rekenen.mjs van: pas dus enkel die bestanden aan.
let inst = {};
const dagSleutel = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date(d));
// items: alle punten van de leerling. isDeze(ids): horen deze nieuwe punten bij de melding? Zo niet gevonden, dan null.
// grens: enkel toetsen vanaf die dag komen in een melding, zoals in de databank (intern.meld_nieuw).
export function puntMelding({ instellingen, sem, regels, items, isDeze, wie, grens = '' }) {
  inst = instellingen || {}; semesters = sem || []; const ik = { id: wie, school: inst.school, niveau: inst.niveau };
  const alle = items.filter(r => !r.verwijderd).map(r => ({ ...vakInItem(regels || [], 'punt', r, { ...r.bron, ...r.eigen }, ik), id: r.id, toegevoegd: r.toegevoegd, bron_: r.bron?.vak || 'een vak', dag_: String(r.bron?.datum || '').slice(0, 10) }));
  const per = new Map(); for (const p of alle.filter(p => p.dag_ >= grens)) { const k = p.toegevoegd + '|' + p.bron_; if (!per.has(k)) per.set(k, []); per.get(k).push(p); }
  const nieuw = [...per.values()].find(l => isDeze(l.map(p => p.id))); if (!nieuw) return null;
  const vak = vakKaal(nieuw[0].vak) || 'een vak', doelen = inst.doelen?.vak || {}, doel = Number(doelen[nieuw[0].vak] ?? doelen[nieuw[0].bron_]) || null;
  const e = puntEffect(vanSchooljaar(alle), nieuw, inst.aandeel ?? 40, doel);
  return { titel: `${nieuw.length > 1 ? 'Nieuwe punten' : 'Nieuw punt'} voor ${vak}`, tekst: puntMeldTekst(inst.meld?.puntTekst || 'effect', nieuw, effectZin(e, vak)) };
}
