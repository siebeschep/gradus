// Haalt alles op en stuurt het stuk per stuk naar de achtergrond, die het naar je Gradus-account zet.
var gradusLoopt = false;
var gradusNr = '';
function scoresWeg(punten, vorig) {
  const deel = punten.length ? punten.filter(p => String(p.score || '').trim()).length / punten.length : 1;
  return punten.length >= 5 && (vorig === undefined ? deel === 0 : deel < 0.2 && vorig >= 0.4);
}
async function gradusHaal({ basis, volledig, klas, beschrijvingen, teksten, bijlagen, id, koppelNr, scores }) {
  if (gradusLoopt && gradusNr === koppelNr) return;
  for (let i = 0; gradusLoopt && i < 240; i++) await new Promise(r => setTimeout(r, 500)); // opnieuw gekoppeld terwijl er nog iets liep
  if (gradusLoopt) return;
  gradusLoopt = true; gradusNr = koppelNr;
  gradusBasis = basis;
  let wie = '', gestopt = false;
  const stuur = bericht => chrome.runtime.sendMessage({ type: 'haal-' + bericht.wat, ...bericht, koppelNr, wie }).catch(() => {});
  // Nooit iets doorsturen van een andere leerling: we kijken vóór het ophalen en nog eens net voor elk stuk vertrekt.
  const zelfde = async () => {
    if (gestopt) return false;
    const nu = await wieAangemeld(basis);
    if (nu && nu === (id || wie || nu)) { wie = nu; return true; }
    gestopt = true;
    throw new Error(nu ? 'Op Smartschool is iemand anders aangemeld dan bij het koppelen. Er is niets veranderd in Gradus.' : 'Gradus kan niet zien wie op Smartschool aangemeld is. Er is niets veranderd in Gradus.');
  };
  const stuurData = async d => { if (await zelfde()) await stuur({ wat: 'data', ...d }); };
  let pct = 1, stap = 'Punten ophalen';
  const meld = (s, p) => { stap = s; pct = Math.max(pct, p); return stuur({ wat: 'stap', pct, stap }); };
  const hartslag = setInterval(() => meld(stap, pct), 5000);
  const fouten = [];
  const rij = ({ id, ...bron }) => ({ id: String(id), bron });
  // "placeholder" = een lesuur in het rooster zonder ingevulde inhoud: ook een les.
  const taakSoort = s => /assignment|to-do/.test(s) ? 'taak' : /lesson|placeholder/.test(s) && !/free/.test(s) ? 'les' : 'andere';
  const sleutelVan = u => { const x = new URL(u); return (x.hostname.endsWith('.smartschool.be') ? x.pathname + x.search : u).slice(-200); };
  // meer.js geeft tussenresultaten via bewaar(); wat verstuurd is, niet opnieuw sturen.
  const gedaan = new Set();
  const data = async d => {
    if (d.planner && !gedaan.has('planner')) {
      gedaan.add('planner');
      const items = d.planner.map(e => rij({ ...e, soort: taakSoort(e.soort) }));
      await stuurData({ soort: 'agenda', items, alle: items.length ? items.map(i => i.id) : null, vanaf: d.vanaf });
    }
    if (d.berichten && !gedaan.has('berichten')) { gedaan.add('berichten'); await stuurData({ soort: 'bericht', items: d.berichten.map(rij) }); }
    if (d.vakken) {
      const vakken = d.vakken.map(v => rij({ id: v.id, naam: v.naam, leerkracht: v.leerkracht, url: v.url, mappen: v.mappen }));
      const bestanden = [...new Map(d.vakken.flatMap(v => v.bestanden.map(f => [sleutelVan(f.url), { id: sleutelVan(f.url), bron: { ...f, vak: v.id } }]))).values()];
      const compleet = bestanden.length && !d.vakken.some(v => v.onvolledig);
      await stuurData({ soort: 'vak', items: vakken });
      await stuurData({ soort: 'bestand', items: bestanden, alle: compleet ? bestanden.map(i => i.id) : null });
    }
  };
  try {
    await meld(stap, 1);
    await zelfde();
    const r = await leesPunten(klas, deel => meld('Punten ophalen', Math.round(1 + 34 * deel)), beschrijvingen);
    if (r.fout) fouten.push('Punten: ' + r.fout);
    // Hernoemt Smartschool een veld, dan zijn plots bijna alle scores leeg. Dan sturen we de punten niet door.
    else if (scoresWeg(r.punten, scores)) fouten.push('Punten: Smartschool geeft bijna geen scores meer door. Je punten in Gradus blijven zoals ze waren.');
    else { const items = r.punten.map(rij); await stuurData({ soort: 'punt', items, alle: items.length ? items.map(i => i.id) : null }); }
    await meld('Rooster ophalen', 35);
    const uit = await leesMeer(volledig, teksten, wie, (s, deel) => meld(s, Math.round(35 + 64 * deel)), data, bijlagen);
    fouten.push(...uit.fouten);
    await data(uit);
    // Rapporten veranderen zelden: enkel bij de volledige rondes.
    if (volledig && typeof leesRapporten === 'function') {
      await meld('Rapporten ophalen', 99);
      const rap = await leesRapporten();
      if (rap.items.length) await stuurData({ soort: 'rapport', items: rap.items });
      fouten.push(...rap.fouten);
    }
  } catch (e) {
    fouten.push(gestopt ? e.message : 'Ophalen mislukt: ' + e.message);
  } finally {
    clearInterval(hartslag);
    gradusLoopt = false;
    await stuur({ wat: 'klaar', fouten, volledig });
  }
}
