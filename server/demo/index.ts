// Demo-accounts voor Gradus. De beheerder maakt, herbegint en verwijdert ze; aanmelden kan met het adres en de vaste code.
// Er vertrekt nooit een mail: gradus.test is een domein dat niet bestaat.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!, SLEUTEL = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(URL_, SLEUTEL, { auth: { persistSession: false, autoRefreshToken: false } });
const KOP = { 'access-control-allow-origin': 'https://siebeschep.github.io', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', 'content-type': 'application/json' };
const zeg = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: KOP });
class Fout extends Error { constructor(t: string, public status = 400) { super(t); } }
const ok = <T>({ data, error }: { data: T; error: { message: string } | null }) => { if (error) throw new Fout(error.message, 500); return data; };

const NAAM: Record<string, string> = { nieuw: 'Nieuwe leerling', secundair: 'Secundair, gevuld', examens: 'In de examens', hoger: 'Hoger onderwijs, gevuld' };
const cijfers = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), x => x % 10).join('');

// ---------- voorbeeldgegevens, altijd rond vandaag ----------
const dagTekst = (d: Date) => d.toISOString().slice(0, 10);
const plus = (d: Date, n: number) => new Date(+d + n * 864e5);
const vandaag = () => new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date()) + 'T12:00:00Z');
function moment(dag: string, uur: string) {
  const z = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Brussels', timeZoneName: 'longOffset' }).formatToParts(new Date(dag + 'T12:00:00Z')).find(p => p.type === 'timeZoneName')!.value.replace('GMT', '') || '+01:00';
  return `${dag}T${uur}:00${z}`;
}
const UREN = [['08:25', '09:15'], ['09:15', '10:05'], ['10:20', '11:10'], ['11:10', '12:00'], ['13:00', '13:50'], ['13:50', '14:40'], ['14:55', '15:45']];
const VAK: Record<string, [string, string, number]> = { // naam: leerkracht, lokaal, niveau in %
  Wiskunde: ['An Claes', 'B104', 74], Nederlands: ['Tom Maes', 'A012', 71], Frans: ['Eva Smets', 'A015', 52], Engels: ['Jan Wouters', 'A018', 81], Biologie: ['Lien Peeters', 'C201', 79], Chemie: ['Koen Jacobs', 'C204', 68], Fysica: ['Koen Jacobs', 'C205', 63],
  Geschiedenis: ['Sara Mertens', 'B110', 77], Aardrijkskunde: ['Pieter Goossens', 'B112', 73], Godsdienst: ['Mia Willems', 'A003', 84], 'Lichamelijke opvoeding': ['Bart Hermans', 'Sporthal', 86] };
const WEEK = [
  ['Wiskunde', 'Wiskunde', 'Nederlands', 'Biologie', 'Frans', 'Geschiedenis', ''], ['Chemie', 'Engels', 'Wiskunde', 'Nederlands', 'Fysica', 'Fysica', 'Godsdienst'],
  ['Frans', 'Aardrijkskunde', 'Biologie', 'Biologie', '', '', ''], ['Nederlands', 'Engels', 'Chemie', 'Chemie', 'Lichamelijke opvoeding', 'Lichamelijke opvoeding', ''], ['Wiskunde', 'Frans', 'Geschiedenis', 'Engels', 'Aardrijkskunde', 'Nederlands', '']];
const PUNT: Record<string, string[]> = { Wiskunde: ['Machten en wortels', 'Goniometrie', 'Vergelijkingen', 'Herhalingstoets'], Nederlands: ['Argumenteren', 'Boekbespreking', 'Spelling'], Frans: ['Vocabulaire unité 2', 'Grammaire: passé composé', 'Spreekoefening'], Engels: ['Tenses', 'Reading test', 'Presentation'], Biologie: ['Immuunsysteem', 'Zintuigen', 'Labo ademhaling'], Chemie: ['Zuren en basen', 'Labo titratie'], Fysica: ['Krachten', 'Arbeid en energie', 'Labo hefboom'], Geschiedenis: ['Interbellum', 'Bronnenonderzoek'], Aardrijkskunde: ['Klimaat', 'Reliëf'], Godsdienst: ['Taak reflectie'], 'Lichamelijke opvoeding': ['Conditietest'] };
type Item = { soort: string; id: string; bron: unknown; eigen: unknown };
const taak = (id: string, vak: string, dag: string, u: number, type: string, af: string, naam: string, eigen: unknown = null): Item => ({ soort: 'agenda', id, bron: { soort: 'taak', vak, naam, van: moment(dag, UREN[u][0]), tot: moment(dag, UREN[u][1]), type, afkorting: af, lokaal: VAK[vak][1], leerkracht: VAK[vak][0], heleDag: false, klaar: false, pe: 'planned-assignments' }, eigen });
const isWeekdag = (d: Date) => ![0, 6].includes(d.getUTCDay());
const lesOp = (vak: string, d: Date) => WEEK[d.getUTCDay() - 1]?.indexOf(vak) ?? -1;
const eersteLes = (vak: string, d: Date): [string, number] => { for (let i = 0; i < 14; i++) { const x = plus(d, i), u = lesOp(vak, x); if (u >= 0) return [dagTekst(x), u]; } return [dagTekst(d), 0]; };

function secundair(examens: boolean): Item[] {
  const nu = vandaag(), uit: Item[] = [], maandag = plus(nu, -((nu.getUTCDay() + 6) % 7));
  for (const [naam, [leerkracht]] of Object.entries(VAK)) uit.push({ soort: 'vak', id: 'demo-vak-' + naam, bron: { naam, leerkracht, url: '', mappen: [] }, eigen: null });
  for (let w = -3; w <= 9; w++) WEEK.forEach((l, d) => l.forEach((vak, u) => { if (!vak) return; const dag = dagTekst(plus(maandag, w * 7 + d));
    uit.push({ soort: 'agenda', id: `demo-les-${dag}-${u}`, bron: { soort: 'les', vak, naam: '', van: moment(dag, UREN[u][0]), tot: moment(dag, UREN[u][1]), type: '', afkorting: '', lokaal: VAK[vak][1], leerkracht: VAK[vak][0], heleDag: false, klaar: false, pe: 'planned-lessons' }, eigen: null }); }));
  // Punten van de voorbije maanden, elke keer dezelfde.
  let n = 0; const start = Math.min(100, Math.max(24, Math.round((+nu - +new Date(`${nu.getUTCMonth() >= 7 ? nu.getUTCFullYear() : nu.getUTCFullYear() - 1}-09-05T12:00:00Z`)) / 864e5)));
  for (const [vak, l] of Object.entries(PUNT)) l.forEach((titel, i) => { n++; const op = [10, 20, 20, 40][n % 4], pct = Math.max(20, Math.min(98, VAK[vak][2] + ((n * 37) % 25) - 12)), dag = dagTekst(plus(nu, -Math.round(3 + (start - 6) * ((n * 29) % 97) / 97)));
    uit.push({ soort: 'punt', id: 'demo-punt-' + n, bron: { titel, vak, score: `${String(Math.round(op * pct / 50) / 2).replace('.', ',')}/${op}`, datum: moment(dag, '00:00'), onderdeel: i === 3 ? 'PW' : 'DW', periode: 'Dagelijks werk', leerkracht: VAK[vak][0], feedback: n % 6 === 0 ? 'Goed gewerkt. Schrijf je tussenstappen altijd op.' : '', klas: [] }, eigen: null }); });
  if (examens) {
    const dagen: Date[] = []; for (let i = 1; dagen.length < 2; i++) if (isWeekdag(plus(nu, -i))) dagen.unshift(plus(nu, -i));
    for (let i = isWeekdag(nu) ? 0 : 1; dagen.length < 9; i++) if (isWeekdag(plus(nu, i))) dagen.push(plus(nu, i));
    const rij: [string, number, number, string][] = [['Wiskunde', 0, 0, 'Hoofdstuk 1 tot 5'], ['Geschiedenis', 1, 0, 'Interbellum en WO II'], ['Biologie', 2, 0, 'Immuunsysteem'], ['Frans', 2, 2, 'Unité 1 tot 4'], ['Chemie', 3, 0, 'Zuren en basen'], ['Fysica', 5, 0, 'Krachten en energie'], ['Nederlands', 6, 0, 'Argumenteren en betoog'], ['Engels', 8, 0, 'Tenses, literature']];
    rij.forEach(([vak, d, u, stof], i) => { const t = taak('demo-ex-' + i, vak, dagTekst(dagen[d]), u, 'Toets', 'TO', stof); (t.bron as Record<string, unknown>).tot = moment(dagTekst(dagen[d]), UREN[u + 1][1]); uit.push(t); });
    uit.push({ soort: 'agenda', id: 'demo-exper', bron: { soort: 'andere', vak: '', naam: 'Proefwerken', van: moment(dagTekst(dagen[0]), '00:00'), tot: moment(dagTekst(dagen[8]), '23:59'), type: '', afkorting: '', lokaal: '', leerkracht: '', heleDag: true, klaar: false, pe: 'planned-generics' }, eigen: null });
    return uit;
  }
  const t = (i: number, vak: string, na: number, type: string, af: string, naam: string, klaar = false) => { const [dag, u] = eersteLes(vak, plus(nu, na)); uit.push(taak('demo-taak-' + i, vak, dag, u, type, af, naam, klaar ? { klaar: true } : null)); };
  t(1, 'Nederlands', 1, 'Taak', 'TA', 'Betoog over sociale media, eerste versie'); t(2, 'Wiskunde', 1, 'Taak', 'TA', 'Oefeningen 4 tot 9'); t(3, 'Biologie', 3, 'Toets', 'TO', 'Immuunsysteem'); t(4, 'Frans', 5, 'Toets', 'TO', 'Vocabulaire unité 3');
  t(5, 'Lichamelijke opvoeding', 1, 'Meebrengen', 'ME', 'Zwemgerief'); t(6, 'Fysica', 7, 'Toets', 'TO', 'Arbeid en energie'); t(7, 'Geschiedenis', 6, 'Taak', 'TA', 'Bronnenonderzoek'); t(8, 'Engels', 0, 'Taak', 'TA', 'Reading: chapter 4', true); t(9, 'Chemie', 9, 'Toets', 'TO', 'Zuren en basen');
  uit.push({ soort: 'bericht', id: 'demo-bericht-1', bron: { van: 'Lien Peeters', onderwerp: 'Labo volgende week', datum: moment(dagTekst(plus(nu, -1)), '16:10'), tekst: 'Dag allemaal\n\nBreng volgende week je labojas en je labobundel mee.\n\nMevrouw Peeters', ongelezen: false, bijlagen: [], bijlageAantal: 0 }, eigen: null });
  return uit;
}
function hoger(): Item[] {
  const nu = vandaag(), uit: Item[] = [], sem = nu.getUTCMonth() >= 1 && nu.getUTCMonth() <= 7 ? 2 : 1;
  const l: [string, number, string, string, string][] = [['Wiskunde 1', 6, '1', '13', ''], ['Programmeren', 7, '1', '16', ''], ['Bedrijfskunde', 5, '1', '8', '11'], ['Communicatie', 4, '1', '14', ''], ['Databanken', 6, '2', '', ''], ['Netwerken', 6, '2', '', ''], ['Statistiek', 5, '2', '', ''], ['Project 1', 9, 'jaar', '', '']];
  for (const [naam, sp, semester, zit1, zit2] of l) uit.push({ soort: 'vak', id: 'demo-hvak-' + naam, bron: null, eigen: { hoger: true, naam, sp: String(sp), semester, zit1: semester === '1' ? zit1 : '', zit2, tolereerd: false, leerkracht: '' } });
  const d = (i: number, vak: string, na: number, type: string, naam: string) => { let x = plus(nu, na); while (!isWeekdag(x)) x = plus(x, 1); const dag = dagTekst(x); uit.push({ soort: 'agenda', id: 'eigen-demo-' + i, bron: null, eigen: { soort: 'taak', type, vak, naam, van: moment(dag, '12:00'), tot: moment(dag, '12:50'), heleDag: false } }); };
  d(1, 'Project 1', 2, 'Taak', 'Tussentijds verslag'); d(2, sem === 2 ? 'Databanken' : 'Programmeren', 5, 'Taak', 'Opdracht 3'); d(3, sem === 2 ? 'Statistiek' : 'Wiskunde 1', 9, 'Toets', 'Tussentijdse toets');
  return uit;
}

// ---------- een account maken en vullen ----------
async function maak(soort: string, naam: string, email: string, code: string, akkoord: string) {
  const u = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: soort === 'nieuw' ? {} : { wachtwoord: true } });
  if (u.error) throw new Fout(u.error.message, 500); const id = u.data.user!.id;
  try {
    ok(await db.from('demo_accounts').insert({ user_id: id, soort, naam, email, code }));
    if (soort !== 'nieuw') {
      const h = soort === 'hoger', s = ok(await db.from('scholen').select('id').eq('niveau', h ? 'hogeschool' : 'secundair').eq('status', 'goed').order('naam').limit(1)) as { id: string }[];
      ok(await db.from('instellingen').upsert({ user_id: id, data: { methode: 'punten', pw: {}, thema: '', naam: h ? 'Jef' : 'Lotte', niveau: h ? 'hogeschool' : 'secundair', school: s[0]?.id || '', klas: h ? 'Toegepaste informatica' : '5 WEWI', jaar: h ? '1e bachelor' : '', aandeel: 40, ingesteld: true, akkoord, demo: soort, plannergezien: false, ...(h ? {} : { doelen: { vak: { Wiskunde: 75, Frans: 55 }, totaal: 72 } }) } }));
      if (!h) ok(await db.from('koppelingen').insert({ user_id: id, hash: 'demo-' + crypto.randomUUID(), laatst: new Date().toISOString() }));
      const items = h ? hoger() : secundair(soort === 'examens');
      for (let i = 0; i < items.length; i += 400) ok(await db.from('items').insert(items.slice(i, i + 400).map(x => ({ user_id: id, ...x }))));
      await db.from('notificaties').delete().eq('user_id', id);
    }
  } catch (e) { await db.auth.admin.deleteUser(id); throw e; }
  return ok(await db.from('demo_accounts').select('user_id,soort,naam,email,code,aangemaakt,gevuld').eq('user_id', id).single());
}
async function beheerder(req: Request) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!t || t.startsWith('sb_')) throw new Fout('Geen toegang', 401);
  const { data, error } = await db.auth.getUser(t); if (error || !data.user) throw new Fout('Geen toegang', 401);
  if (!ok(await db.from('beheerders').select('user_id').eq('user_id', data.user.id).maybeSingle())) throw new Fout('Geen toegang', 403);
  const i = ok(await db.from('instellingen').select('data').eq('user_id', data.user.id).maybeSingle()) as { data: Record<string, string> } | null; return i?.data?.akkoord || '';
}
const rijVan = async (id: string) => { const r = ok(await db.from('demo_accounts').select('*').eq('user_id', id).maybeSingle()) as Record<string, string> | null; if (!r) throw new Fout('Dit is geen demo-account.', 404); return r; };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: KOP });
  try {
    if (req.method !== 'POST') throw new Fout('Enkel POST', 405);
    const v = await req.json().catch(() => ({})) as Record<string, string>;
    if (v.doe === 'aanmelden') {
      // Met het adres en de vaste code. Hoogstens 10 pogingen per uur en per account.
      const email = String(v.email || '').trim().toLowerCase(), r = ok(await db.from('demo_accounts').select('user_id,code,pogingen,poging_vanaf').eq('email', email).maybeSingle()) as { user_id: string; code: string; pogingen: number; poging_vanaf: string } | null;
      if (!r) throw new Fout('Die code klopt niet.', 403);
      const vers = Date.now() - +new Date(r.poging_vanaf) > 36e5, n = vers ? 0 : r.pogingen; if (n >= 10) throw new Fout('Te veel pogingen. Wacht een uur.', 429);
      const goed = String(v.code || '').trim() === r.code; ok(await db.from('demo_accounts').update(goed ? { pogingen: 0, poging_vanaf: new Date().toISOString() } : { pogingen: n + 1, ...(vers ? { poging_vanaf: new Date().toISOString() } : {}) }).eq('user_id', r.user_id));
      if (!goed) throw new Fout('Die code klopt niet.', 403);
      const l = await db.auth.admin.generateLink({ type: 'magiclink', email }); if (l.error) throw new Fout(l.error.message, 500);
      return zeg({ token_hash: l.data.properties!.hashed_token });
    }
    const akkoord = await beheerder(req);
    if (v.doe === 'maak') {
      if (!NAAM[v.soort]) throw new Fout('Kies een soort.');
      const al = ok(await db.from('demo_accounts').select('email')) as { email: string }[]; if (al.length >= 20) throw new Fout('Je hebt al 20 demo-accounts. Verwijder er eerst een.');
      const nr = Math.max(0, ...al.map(x => Number(/\d+/.exec(x.email)![0]))) + 1;
      return zeg(await maak(v.soort, String(v.naam || '').trim().slice(0, 60) || NAAM[v.soort], `demo-${nr}@gradus.test`, cijfers(), akkoord));
    }
    const r = await rijVan(v.id);
    if (v.doe === 'opnieuw') { const w = await db.auth.admin.deleteUser(r.user_id); if (w.error) throw new Fout(w.error.message, 500); return zeg(await maak(r.soort, r.naam, r.email, r.code, akkoord)); }
    if (v.doe === 'naam') { const naam = String(v.naam || '').trim().slice(0, 60); if (!naam) throw new Fout('Vul een naam in.'); ok(await db.from('demo_accounts').update({ naam }).eq('user_id', r.user_id)); return zeg({ ok: true }); }
    if (v.doe === 'verwijder') { const w = await db.auth.admin.deleteUser(r.user_id); if (w.error) throw new Fout(w.error.message, 500); return zeg({ ok: true }); }
    throw new Fout('Onbekende vraag');
  } catch (e) { return zeg({ fout: e instanceof Fout ? e.message : 'Er ging iets mis.' }, e instanceof Fout ? e.status : 500); }
});
