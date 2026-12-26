// Draait in het Smartschool-tabblad, met jouw eigen aanmelding.
// Beschrijving van een toets, om "formatief" of "diagnostisch" te herkennen.
function beschrijvingVan(...bronnen) {
  const uit = new Set(), over = /^(graphic|feedback|courses|component|period|gradebookOwner|details|centralTendencies)$/;
  const loop = (o, diep) => {
    if (!o || typeof o !== 'object' || diep > 3) return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string') { if (/^(description|omschrijving|beschrijving|comment|info)$/i.test(k) && v.trim()) uit.add(v.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()); }
      else if (k === 'details' || !over.test(k)) loop(v, diep + 1);
    }
  };
  bronnen.forEach(b => loop(b, 0));
  return [...uit].join(' · ').slice(0, 1000);
}
async function leesPunten(bekend = {}, meld = () => {}, bekendeTekst = {}) {
  const alles = [];
  try {
    for (let pagina = 1; pagina <= 40; pagina++) {
      const r = await ssFetch(`/results/api/v1/evaluations/?pageNumber=${pagina}&itemsOnPage=50`, { headers: { Accept: 'application/json' } });
      if (!r.ok) return { fout: `Smartschool antwoordde met fout ${r.status}. Ben je aangemeld?` };
      const data = await r.json();
      if (!Array.isArray(data)) return { fout: 'Onverwacht antwoord van Smartschool.' };
      alles.push(...data);
      meld(Math.min(0.3, pagina * 0.1));
      if (data.length < 50) break;
    }
  } catch (e) {
    return { fout: 'Ophalen mislukt. Meld je opnieuw aan en probeer nog eens.' };
  }
  // Klasgemiddelde staat in de details per toets; enkel ophalen wat we nog niet hebben.
  const klas = { ...bekend }, tekst = { ...bekendeTekst };
  const nieuw = alles.filter(e => !(e.identifier in klas) || !(e.identifier in tekst));
  for (let i = 0; i < nieuw.length; i += 5) {
    await Promise.all(nieuw.slice(i, i + 5).map(async e => {
      try {
        const r = await ssFetch(`/results/api/v1/evaluations/${e.identifier}`, { headers: { Accept: 'application/json' } });
        if (r.ok) { const d = await r.json(); klas[e.identifier] = d?.details?.centralTendencies ?? []; tekst[e.identifier] = beschrijvingVan(e, d); }
      } catch (_) { /* zonder klasgemiddelde verder */ }
    }));
    meld(0.3 + 0.7 * Math.min(1, (i + 5) / nieuw.length));
  }
  return {
    punten: alles.map(e => ({
      id: e.identifier,
      titel: e.name,
      datum: e.date,
      score: e.graphic?.description ?? '',
      onderdeel: e.component?.abbreviation || e.component?.name || '',
      vak: e.courses?.[0]?.name || 'Onbekend vak',
      periode: e.period?.name || 'Zonder periode',
      leerkracht: e.gradebookOwner?.name?.startingWithFirstName || '',
      feedback: (e.feedback || []).map(f => f.text).filter(Boolean).join(' '),
      klas: klas[e.identifier] || [],
      beschrijving: tekst[e.identifier] ?? beschrijvingVan(e)
    }))
  };
}
