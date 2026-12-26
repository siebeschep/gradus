// Verstuurt klaargezette meldingen als pushbericht. Wordt elke minuut door de database geroepen.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHash } from 'node:crypto';
import { puntMelding } from './rekenen.mjs';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const antwoord = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });

// Meldingen over nieuwe punten krijgen hier pas hun tekst, volgens wat de leerling koos. Ze gaat versleuteld naar het toestel en wordt nergens bewaard.
// Lukt er iets niet, dan vertrekt de gewone melding zonder cijfers.
const hash = (ids: string[]) => 'punt:' + createHash('md5').update(ids.join(',')).digest('hex');
async function punten(rij: any[]) {
  if (!rij.length) return;
  const { data: l } = await db.from('notificaties').select('id,user_id,sleutel').in('id', [...new Set(rij.map(m => m.id))]).like('sleutel', 'punt:%');
  if (!l?.length) return;
  const [{ data: sem }, { data: regels }] = await Promise.all([db.from('semesters').select('start1,start2,bereik,doel'), db.from('vaknamen').select('id,van,sleutel,naar,bereik,doel')]);
  const grens = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  for (const wie of new Set(l.map(n => n.user_id))) {
    try {
      const [{ data: i }, { data: items }] = await Promise.all([db.from('instellingen').select('data').eq('user_id', wie).maybeSingle(), db.from('items').select('id,bron,eigen,verwijderd,toegevoegd').eq('user_id', wie).eq('soort', 'punt').limit(1000)]);
      for (const n of l.filter(n => n.user_id === wie)) {
        const u = puntMelding({ instellingen: i?.data, sem, regels, items: items || [], wie, grens, isDeze: (ids: string[]) => [[...ids].sort(), [...ids].sort((a, b) => a.localeCompare(b))].some(x => hash(x) === n.sleutel) });
        if (u) for (const m of rij) if (m.id === n.id) { m.titel = u.titel; m.tekst = u.tekst; }
      }
    } catch (e: any) { console.warn('punten', e?.message); }
  }
}

Deno.serve(async (req: Request) => {
  const { data: g, error } = await db.rpc('push_geheimen');
  if (error || !g?.cron) return antwoord({ fout: 'niet klaar' }, 500);
  if (req.method !== 'POST' || req.headers.get('x-cron') !== g.cron) return antwoord({ fout: 'geen toegang' }, 401);
  // De sleutels worden hier op de server gemaakt en komen nergens anders.
  if (!g.vapid_publiek) {
    const k = webpush.generateVAPIDKeys();
    await db.rpc('push_zet_sleutels', { p_publiek: k.publicKey, p_prive: k.privateKey });
    return antwoord({ sleutels: 'gemaakt' });
  }
  webpush.setVapidDetails('https://siebeschep.github.io/gradus/', g.vapid_publiek, g.vapid_prive);
  const { data: rij, error: fout } = await db.rpc('push_wachtrij');
  if (fout) return antwoord({ fout: fout.message }, 500);
  await punten(rij).catch((e: any) => console.warn('punten', e?.message));
  let gelukt = 0, mislukt = 0, weg = 0;
  for (let i = 0; i < rij.length; i += 20) {
    await Promise.all(rij.slice(i, i + 20).map(async (m: any) => {
      try {
        await webpush.sendNotification({ endpoint: m.endpoint, keys: { p256dh: m.p256dh, auth: m.auth } },
          JSON.stringify({ titel: m.titel, tekst: m.tekst, scherm: m.scherm, id: m.id }), { TTL: 43200, urgency: 'high', timeout: 10000 });
        gelukt++;
      } catch (e: any) {
        // Het toestel bestaat niet meer: abonnement opruimen.
        if (e?.statusCode === 404 || e?.statusCode === 410) { await db.from('push_abonnementen').delete().eq('endpoint', m.endpoint); weg++; }
        else { mislukt++; console.warn('push', e?.statusCode, e?.message); }
      }
    }));
  }
  return antwoord({ gelukt, mislukt, weg });
});
