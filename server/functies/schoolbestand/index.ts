// De extensie zet een bestand van Smartschool klaar in de eigen, afgeschermde map van de leerling.
// Aanmelden gebeurt met de koppelsleutel van de extensie (enkel de hash staat in de databank).
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const BAK = 'schoolbestanden', MB = 1024 * 1024, MAX = 25 * MB, VANZELF = 150 * MB, TOTAAL = 250 * MB;
const antwoord = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
const hex = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return antwoord({ fout: 'geen toegang' }, 405);
  const v = await req.json().catch(() => null);
  if (!v || !/^[0-9a-f]{64}$/.test(v.sleutel || '') || typeof v.id !== 'string' || !v.id || v.id.length > 260) return antwoord({ fout: 'ongeldige vraag' }, 400);
  const { data: k } = await db.from('koppelingen').select('user_id').eq('hash', await hex(v.sleutel)).maybeSingle();
  if (!k) return antwoord({ fout: 'ongeldige koppeling' }, 401);
  const wie = k.user_id as string, pad = `${wie}/${(await hex(v.id)).slice(0, 40)}`;
  const versie = String(v.versie || '').slice(0, 60);
  const { data: rij } = await db.from('school_bestanden').select('gevraagd,gezet').eq('user_id', wie).eq('id', v.id).maybeSingle();
  const zet = (w: Record<string, unknown>) => db.from('school_bestanden').upsert({ user_id: wie, id: v.id, versie, ...w });

  if (v.actie === 'mislukt') { await zet({ fout: String(v.fout || 'mislukt').slice(0, 60), gezet: null }); return antwoord({ goed: true }); }

  const { data: alle } = await db.from('school_bestanden').select('id,grootte,gevraagd,gezet').eq('user_id', wie).not('gezet', 'is', null).neq('id', v.id).order('gezet', { ascending: true }).limit(5000);
  let gebruikt = (alle || []).reduce((n, r) => n + (r.grootte || 0), 0);

  if (v.actie === 'start') {
    const n = Number(v.grootte);
    if (!Number.isInteger(n) || n < 1) return antwoord({ fout: 'leeg' }, 422);
    if (n > MAX) return antwoord({ fout: 'te groot' }, 413);
    if (!rij?.gevraagd && gebruikt + n > VANZELF) return antwoord({ fout: 'vol' }, 409);
    // Zelf gevraagd gaat voor: maak dan plaats door de oudste kopieën te wissen die vanzelf kwamen, en daarna de oudste gevraagde.
    const volgorde = [...(alle || []).filter((r) => !r.gevraagd), ...(alle || []).filter((r) => r.gevraagd)], weg: string[] = [];
    for (const r of volgorde) { if (gebruikt + n <= TOTAAL) break; weg.push(r.id); gebruikt -= r.grootte || 0; }
    for (let i = 0; i < weg.length; i += 50) await db.from('school_bestanden').delete().eq('user_id', wie).in('id', weg.slice(i, i + 50));
    const { data, error } = await db.storage.from(BAK).createSignedUploadUrl(pad, { upsert: true });
    if (error) return antwoord({ fout: error.message }, 500);
    return antwoord({ url: data.signedUrl });
  }
  if (v.actie === 'klaar') {
    const { data: info, error } = await db.storage.from(BAK).info(pad);
    if (error || !info) return antwoord({ fout: 'niet gevonden' }, 404);
    const { error: e } = await zet({ pad, grootte: Number(info.size) || 0, gezet: new Date().toISOString(), fout: null });
    if (e) return antwoord({ fout: e.message }, 500);
    return antwoord({ goed: true });
  }
  return antwoord({ fout: 'ongeldige vraag' }, 400);
});
