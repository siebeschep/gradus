// Bestanden van Smartschool openen in Gradus zelf: cursusbestanden, bijlagen bij berichten en je originele rapporten.
// Drie wegen: 1. je eigen kopie (klaargezet voor je gsm), 2. op je laptop rechtstreeks via de extensie, 3. vragen om het klaar te zetten.
const SCHOOLPAD = /^https:\/\/[a-z0-9-]+\.smartschool\.be\/(Documents\/(Download|Wopi)\/|skore\/api\/|\?module=Messages&file=download)/i;
const EXTNODIG = [0, 9, 0]; let extVersie = null;
const extKan = () => { if (!extensie || !extVersie) return false; const v = extVersie.split('.').map(Number); for (let i = 0; i < 3; i++) if ((v[i] || 0) !== EXTNODIG[i]) return (v[i] || 0) > EXTNODIG[i]; return true; };
const isSchoolBestand = f => !BEKIJK && !isHoger() && SCHOOLPAD.test(f.download || f.url || '');
const schoolBewaard = new Map(), schoolVragen = new Map(); let schoolNr = 0;
addEventListener('message', e => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.gradus === 'extensie' && e.data.versie) extVersie = e.data.versie;
  if (e.data?.gradus !== 'bestand') return; const v = schoolVragen.get(e.data.nr); if (!v) return;
  v.leeft(); if (e.data.deel !== undefined) return v.stap?.(e.data.deel); schoolVragen.delete(e.data.nr); clearTimeout(v.klok); e.data.fout ? v.nee(Object.assign(new Error(e.data.fout), { school: true })) : v.ja(new Blob([e.data.buffer]));
});
const viaExtensie = (s, stap) => new Promise((ja, nee) => {
  const nr = ++schoolNr, v = { ja, nee, stap, leeft() { clearTimeout(v.klok); v.klok = setTimeout(() => { schoolVragen.delete(nr); nee(Object.assign(new Error('stil'), { school: true })); }, 25000); } }; schoolVragen.set(nr, v); v.leeft();
  window.postMessage({ gradus: 'bestand-vraag', nr, url: s.url, bericht: s.bericht || '' }, location.origin);
});
async function schoolRij(s) { const { data, error } = await db.from('school_bestanden').select('pad,versie,gevraagd,gezet,fout').eq('user_id', gebruiker.id).eq('id', s.id).maybeSingle(); if (error) throw new Error('laden'); return data; }
async function viaKopie(pad, stap) {
  const { data, error } = await db.storage.from('schoolbestanden').createSignedUrl(pad, 600); if (error) throw new Error('laden');
  const r = await fetch(data.signedUrl); if (!r.ok) throw new Error('laden'); const n = +r.headers.get('content-length'); if (!r.body || !n || n < 5e5) return r.blob();
  const l = r.body.getReader(), stuk = []; let af = 0; for (;;) { const { done, value } = await l.read(); if (done) break; stuk.push(value); af += value.length; stap?.(Math.min(.99, af / n)); } return new Blob(stuk);
}
async function schoolBlob(s, stap) {
  if (schoolBewaard.has(s.id)) return schoolBewaard.get(s.id);
  const kan = extKan(); let rij = null, b = null; try { rij = await schoolRij(s); } catch (e) { if (!kan) throw e; }
  // Is het bestand op Smartschool intussen vernieuwd, dan gaat het echte voor.
  const vers = rij?.gezet && (!s.versie || rij.versie === s.versie); let mis = null;
  if (vers || rij?.gezet && !kan) try { b = await viaKopie(rij.pad, stap); } catch (e) { if (!kan) throw e; }
  if (!b && kan) try { b = await viaExtensie(s, stap); } catch (e) { mis = e.message; }
  if (!b) throw Object.assign(new Error('school'), { toon: k => schoolKaart(s, rij, mis, k) });
  schoolBewaard.set(s.id, b); while (schoolBewaard.size > 8) schoolBewaard.delete(schoolBewaard.keys().next().value); return b;
}
// Nog niet te openen: zeg waarom, en wat er nu kan.
function schoolKaart(s, rij, mis, { stapel, opnieuw, open }) {
  const buitenK = () => buiten('Openen in Smartschool', s.url, 'knop stil'), groot = s.kb > 25600;
  const teken_ = (titel, tekst, ...k) => { const x = el('div', 'dockaart', s.tegel(), el('b', '', titel), el('p', '', tekst), el('div', 'knoppen', ...k.filter(Boolean))); stapel.replaceChildren(x); return x; };
  if (mis) return mis === 'aanmelden' ? teken_('Meld je aan bij Smartschool', 'Doe dat in dezelfde browser en probeer dan opnieuw.', buiten('Naar Smartschool', new URL(s.url).origin, 'knop'), knop('knop stil', opnieuw, 'Probeer opnieuw'))
    : teken_('Dit bestand kan niet worden geladen', mis === 'weg' ? 'Het staat niet meer op Smartschool, of je mag het niet zien.' : 'De extensie kreeg het niet van Smartschool.', knop('knop', opnieuw, 'Probeer opnieuw'), buitenK());
  if (muis() && extensie && !extKan()) return teken_('Werk de extensie bij', 'Met de nieuwste versie van de Gradus-extensie opent dit bestand hier meteen.', buitenK());
  if (groot) return teken_('Te groot om klaar te zetten', `Dit bestand is ${grGrootte(s.kb * 1024)}. In Chrome op je laptop opent Gradus het wel, met de extensie.`, buitenK());
  const wacht = () => {
    teken_('Wordt klaargezet', 'Zodra je laptop met Chrome aanstaat, zet de extensie het hier klaar. Dat duurt dan een paar minuten. Het bestand verschijnt dan automatisch.', buitenK());
    const kijk = async () => { if (!open() || !stapel.querySelector('.dockaart')) return; try { const r = await schoolRij(s); if (r?.gezet) return opnieuw(); if (r?.fout) return mislukt(r.fout); } catch (_) {} setTimeout(kijk, 8000); }; setTimeout(kijk, 8000);
  };
  const vraag = async () => { const { error } = await db.rpc('vraag_schoolbestand', { p_id: s.id, p_url: s.url, p_versie: s.versie || '' }); if (error) return meldFout(error.message); wacht(); };
  const mislukt = f => teken_(f === 'te groot' ? 'Te groot om klaar te zetten' : f === 'leeg' ? 'Dit bestand is leeg' : 'Klaarzetten is mislukt', f === 'te groot' ? 'In Chrome op je laptop opent Gradus het wel, met de extensie.' : f === 'leeg' ? 'In Smartschool staat enkel een titel.' : 'Het staat misschien niet meer op Smartschool.', f === 'te groot' || f === 'leeg' ? null : knop('knop', vraag, 'Probeer opnieuw'), f === 'leeg' ? null : buitenK());
  if (rij?.fout) return mislukt(rij.fout); if (rij?.gevraagd && !rij.gezet) return wacht();
  if (!gekoppeld) return teken_('Nog niet in Gradus', 'Koppel eerst de Gradus-extensie op je laptop. Daarna open je bestanden hier.', buitenK());
  teken_('Staat nog niet klaar', 'Grotere en oudere bestanden zet Gradus niet automatisch klaar. Na één aanvraag blijft het bestand hier beschikbaar.', knop('knop', vraag, 'Klaarzetten'), buitenK());
}
// s: { id, naam, sub, url, versie, kb, bericht, tegel }
function openSchool(s) {
  toonDocument({ naam: s.naam, sub: s.sub, tegel: s.tegel, src: async stap => { const b = await schoolBlob(s, stap); return URL.createObjectURL(b); }, acties: () => [['Openen in Smartschool', () => window.open(s.url, '_blank', 'noopener')]], extern: () => window.open(s.url, '_blank', 'noopener') });
}
// De link blijft een echte link (nieuw tabblad met ⌘ of Ctrl), maar een gewone klik opent hier.
const schoolLink = (a, s) => { a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openSchool(s); }); return a; };
const schoolVanBestand = (f, waar) => ({ id: f.id, naam: naamMetSoort(f), sub: [waar, f.datum && dagMaand(f.datum)].filter(Boolean).join(', '), url: f.download || f.url, versie: f.datum || '', kb: f.kb || 0, tegel: () => gbTegel(f) });
const schoolVanBijlage = (f, b) => ({ id: 'msg:' + (/fileID=(\d+)/.exec(f.url)?.[1] || f.url), naam: f.naam, sub: [b.van, b.datum && dagMaand(b.datum)].filter(Boolean).join(', '), url: f.url, versie: '', kb: f.kb || 0, bericht: b.id, tegel: () => gbTegel(f) });
const schoolVanRapport = r => ({ id: 'rap:' + r.id, naam: (r.naam || 'Rapport') + '.pdf', sub: [r.klas, r.schooljaar].filter(Boolean).join(', '), url: r.link, versie: r.datum || '', kb: 0, tegel: () => gbTegel({ naam: 'r.pdf' }) });
// Smartschool toont vaak een naam zonder extensie. Voor bewaren of delen hoort die er wel bij.
const naamMetSoort = f => /\.[a-z0-9]{2,5}$/i.test(f.naam) ? f.naam : f.naam + (/pdf/i.test(f.soort) ? '.pdf' : /word/i.test(f.soort) ? '.docx' : /powerpoint/i.test(f.soort) ? '.pptx' : /excel/i.test(f.soort) ? '.xlsx' : '');
