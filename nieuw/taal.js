// Foutmeldingen in gewone taal. Eigen Nederlandse meldingen (van de app of de databank) blijven staan; wat we niet kennen, is technisch en gaat enkel naar de console.
const ONBEKEND = 'De actie is mislukt. Probeer opnieuw of meld het probleem.';
const FOUTZIN = [
  [/row-level security|permission denied|^(niet toegestaan|geen toegang)\.?$/i, 'je hebt hier geen toegang toe. Open Gradus opnieuw en probeer nog eens.'],
  [/failed to fetch|load failed|network ?error|network request|^geen verbinding/i, 'geen verbinding. Controleer je internet.'],
  [/^niet aangemeld$|jwt expired|invalid jwt|refresh token/i, 'je bent niet meer aangemeld. Meld je opnieuw aan.'],
  [/^te veel groepen vandaag$/i, 'je maakte vandaag al veel groepen. Probeer het morgen opnieuw.'], [/^te veel meldingen vandaag$/i, 'je meldde vandaag al veel. Probeer het morgen opnieuw.'], [/^te veel toestellen$/i, 'je hebt op te veel toestellen meldingen aan. Schakel ze eerst uit op een ander toestel.'],
];
const isGewoon = t => /(^|[^\p{L}])(je|jouw|deze|dit|niet|geen|een|het|kies|vul|typ|enkel|al|probeer|iemand|hoogstens|ongeldige (?:waarde|instellingen)|ongeldig moment)(?![\p{L}])/iu.test(t);
const foutZin = t => { const m = FOUTZIN.find(([re]) => re.test(t)); return m ? m[1] : isGewoon(t) ? t : null; };
// t is een zin, of "Wat er mislukte: de fout".
function gewoneTaal(t) {
  t = String(t || ''); if (t.includes(ONBEKEND)) return ONBEKEND; const m = /^([^:.]{3,60}): ([\s\S]*)$/.exec(t), z = foutZin(m ? m[2] : t);
  if (z === null) { console.error('Gradus:', t); return ONBEKEND; } return m ? `${m[1]}: ${z}` : z.charAt(0).toUpperCase() + z.slice(1);
}
// Fouten bij het aanmelden, van Supabase.
function vertaal(t) {
  t = String(t || '');
  if (/rate limit/i.test(t)) return 'Er zijn te veel aanmeldmails verstuurd. Wacht een uur, of meld je aan met je wachtwoord.';
  if (/invalid login/i.test(t)) return 'E-mailadres of wachtwoord is onjuist.';
  if (/security purposes|only request this after/i.test(t)) return 'Wacht een minuut en probeer opnieuw.';
  if (/banned/i.test(t)) return 'Dit account is geblokkeerd.';
  if (/different from the old/i.test(t)) return 'Kies een ander wachtwoord dan je vorige.';
  if (/email address.*invalid|validate email/i.test(t)) return 'Dit e-mailadres is ongeldig. Controleer het.';
  if (/weak|password should|known to be/i.test(t)) return 'Dit wachtwoord is te eenvoudig. Kies een ander.';
  return gewoneTaal(t);
}
if (typeof module !== 'undefined') module.exports = { gewoneTaal, vertaal, ONBEKEND };
