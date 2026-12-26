// Verstuurt klaargezette meldingen als pushbericht. Wordt elke minuut door de database geroepen.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const antwoord = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });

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
