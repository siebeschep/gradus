// Maakt van je toetsen, examens en taken een agendabestand (iCalendar). Geen punten, berichten of lessen: die komen hier niet eens binnen.
const soortVan = e => e.soort === 'andere' || /^examen/i.test(e.type || '') ? 'Examen' : /toets|proef|examen/i.test(e.type || '') || e.afkorting === 'TO' ? 'Toets' : /meebreng/i.test(e.type || '') || e.afkorting === 'ME' ? 'Meebrengen' : 'Taak';
const vrijTekst = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
// Een regel mag hoogstens 75 bytes lang zijn: de rest gaat naar een volgende regel, die met een spatie begint.
function vouw(regel) {
  const enc = new TextEncoder(); let uit = '', nu = 0;
  for (const c of regel) { const n = enc.encode(c).length; if (nu + n > 74) { uit += '\r\n '; nu = 1; } uit += c; nu += n; }
  return uit;
}
const zuluTijd = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const dagHier = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d)).replace(/-/g, '');
const dagErna = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + 1)).toISOString().slice(0, 10).replace(/-/g, '');
// Staat er geen tijdzone bij, dan is het onze tijd: de server zelf rekent in Londen.
function lees(s) {
  s = String(s || ''); if (/(Z|[+-]\d\d:?\d\d)$/.test(s) && s.includes('T')) return new Date(s);
  const d = new Date((s.length < 11 ? s.slice(0, 10) + 'T00:00:00' : s.replace(' ', 'T')) + 'Z'); if (isNaN(d)) return d;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
  return new Date(2 * d - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}
function gebeurtenis(e, nu) {
  const van = lees(e.van); if (isNaN(van)) return null; const eind = e.tot ? lees(e.tot) : null, vak = vakKaal(e.vak);
  const soort = soortVan(e), naam = String(e.naam || '').trim(), titel = [[soort, vak].filter(Boolean).join(' '), naam && naam !== vak && naam.toLowerCase() !== soort.toLowerCase() ? naam : ''].filter(Boolean).join(': ');
  const tot = eind > van ? eind : new Date(+van + 50 * 6e4), d1 = dagHier(van), d2 = dagErna(eind > van ? dagHier(+eind - 1) : d1);
  return ['BEGIN:VEVENT', `UID:${e.id}@gradus`, `DTSTAMP:${zuluTijd(e.bijgewerkt && !isNaN(new Date(e.bijgewerkt)) ? e.bijgewerkt : nu)}`,
    ...(e.heleDag ? [`DTSTART;VALUE=DATE:${d1}`, `DTEND;VALUE=DATE:${d2}`] : [`DTSTART:${zuluTijd(van)}`, `DTEND:${zuluTijd(tot)}`]),
    `SUMMARY:${vrijTekst((e.klaar === true ? '✓ ' : '') + titel)}`, e.lokaal ? `LOCATION:${vrijTekst(e.lokaal)}` : null, 'TRANSP:TRANSPARENT', 'END:VEVENT'].filter(Boolean);
}
// d = wat de databank gaf. Bestaat de link niet meer, dan is d leeg: de agenda-app krijgt een lege agenda, zodat je toetsen er verdwijnen.
export function maakAgenda(d, regels = [], nu = new Date()) {
  const items = (d?.items || []).map(({ eigenVak, ...e }) => vakInItem(regels, 'agenda', { bron: eigenVak ? null : {}, eigen: {} }, e, d.wie));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gradus//Agenda//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Gradus', 'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...items.flatMap(e => gebeurtenis(e, nu) || []), 'END:VCALENDAR'].map(vouw).join('\r\n') + '\r\n';
}
