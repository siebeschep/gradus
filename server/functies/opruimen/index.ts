// Wist bestanden uit de opslag waarvan de rij weg is (bericht, taak, groep, schoolbestand of account verwijderd) en losse uploads van meer dan een dag oud.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const antwoord = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });

async function ruim(bak: string, lijstVan: string, klaar: string) {
  const { data: lijst, error } = await db.rpc(lijstVan);
  if (error) throw new Error(error.message);
  let gewist = 0;
  for (let i = 0; i < lijst.length; i += 100) {
    const deel: string[] = lijst.slice(i, i + 100);
    const { error: e } = await db.storage.from(bak).remove(deel);
    if (e) { console.warn('opruimen', bak, e.message); continue; }
    await db.rpc(klaar, { p: deel }); gewist += deel.length;
  }
  return gewist;
}

Deno.serve(async (req: Request) => {
  const { data: g, error } = await db.rpc('push_geheimen');
  if (error || !g?.cron) return antwoord({ fout: 'niet klaar' }, 500);
  if (req.method !== 'POST' || req.headers.get('x-cron') !== g.cron) return antwoord({ fout: 'geen toegang' }, 401);
  try {
    const groep = await ruim('groepbestanden', 'opruim_lijst', 'opruim_klaar');
    const school = await ruim('schoolbestanden', 'school_opruim_lijst', 'school_opruim_klaar');
    return antwoord({ gewist: groep + school });
  } catch (e) { return antwoord({ fout: (e as Error).message }, 500); }
});
