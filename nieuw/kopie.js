// Wat je de vorige keer zag, staat er meteen weer: één kopie van je gegevens op dit toestel, enkel van wie aangemeld is.
// Afmelden, je account verwijderen of een ander account wist ze. Bij meekijken en in een demo bewaren we niets.
const KOPIE_VERSIE = 1, metKopie = () => !BEKIJK && !DEMO && !VOORBEELD && 'indexedDB' in window;
let kopieDb_ = null, kopieTijd, kopieBeurt = 0, uitKopie = false;
const kopieDb = () => kopieDb_ ||= new Promise((k, mis) => { const v = indexedDB.open('gradus-kopie', 1); v.onupgradeneeded = () => v.result.createObjectStore('stand'); v.onsuccess = () => { v.result.onversionchange = () => { v.result.close(); kopieDb_ = null; }; k(v.result); }; v.onerror = v.onblocked = () => { kopieDb_ = null; mis(v.error); }; });
const kopieDoe = async (soort, f) => { const d = await kopieDb(); return new Promise((k, mis) => { const t = d.transaction('stand', soort), v = f(t.objectStore('stand')); t.oncomplete = () => k(v?.result); t.onerror = t.onabort = () => mis(t.error); }); };
const wisKopie = () => { clearTimeout(kopieTijd); return !VOORBEELD && 'indexedDB' in window ? kopieDoe('readwrite', s => s.clear()).catch(() => {}) : Promise.resolve(); };
function bewaarKopie() {
  clearTimeout(kopieTijd); if (!metKopie() || !gebruiker || !geladen || !standSinds) return; kopieBeurt = rijBeurt;
  const w = { versie: KOPIE_VERSIE, wie: gebruiker.id, sinds: standSinds, vast: standVast, delen: deelRauw, rijen };
  return kopieDoe('readwrite', s => s.put(w, 'nu')).catch(() => {}); // vol of geblokkeerd: dan openen we de volgende keer gewoon zonder
}
const kopieStraks = () => { clearTimeout(kopieTijd); kopieTijd = setTimeout(bewaarKopie, 1500); };
document.addEventListener('visibilitychange', () => { if (document.hidden && kopieBeurt !== rijBeurt) bewaarKopie(); });
// Wie is hier aangemeld? Uit de bewaarde sessie, zodat we niet op het internet moeten wachten. Supabase kijkt ze daarna echt na.
function sessieHier() { try { const s = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k)))); return s?.user?.id && s.refresh_token ? s.user : null; } catch (_) { return null; } }
async function startKopie() {
  const wie = metKopie() && sessieHier(); if (!wie) return;
  try {
    const k = await Promise.race([kopieDoe('readonly', s => s.get('nu')), new Promise(r => setTimeout(r, 1200))]); if (!k || gebruiker) return;
    if (k.versie !== KOPIE_VERSIE || k.wie !== wie.id) return void wisKopie();
    if (!wie.user_metadata?.wachtwoord) return;
    gebruiker = wie; accountVan = wie.id; uitKopie = true; rijen = k.rijen; Object.assign(deelRauw, k.delen); neemDelen(k.delen, wie.id); standSinds = k.sinds; standVast = k.vast; geladen = true; vergeet(); zetHuidig();
    $('app').hidden = false; teken();
  } catch (_) { if (uitKopie) { uitKopie = false; geladen = false; gebruiker = null; vergeetStand(); wisKopie(); } } // een kapotte kopie houdt de app nooit tegen
}
