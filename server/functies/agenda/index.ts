// Geeft de toetsen en taken achter een geheime agenda-link. De link zelf is de sleutel: er is geen aanmelding, dus staat verify_jwt uit.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { maakAgenda } from './ics.mjs';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const kop = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Enkel lezen.', { status: 405, headers: { ...kop, Allow: 'GET, HEAD' } });
  const sleutel = /\/agenda\/([A-Za-z0-9_-]{43})\.ics$/.exec(new URL(req.url).pathname)?.[1];
  if (!sleutel) return new Response('Deze link bestaat niet.', { status: 404, headers: kop });
  const [{ data, error }, { data: regels }] = await Promise.all([db.rpc('agenda_lees', { p_sleutel: sleutel }), db.from('vaknamen').select('id,van,sleutel,naar,bereik,doel')]);
  // Nooit de link in een logboek zetten.
  if (error) { console.warn('agenda', error.code); return new Response('Even niet bereikbaar.', { status: 503, headers: { ...kop, 'Retry-After': '600' } }); }
  return new Response(req.method === 'HEAD' ? null : maakAgenda(data, regels || []), { headers: { ...kop, 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="gradus.ics"' } });
});
