// Een kleine nagemaakte Supabase bovenop een echte, lege Postgres: zo testen we met de echte regels, triggers en functies,
// maar zonder één echt account. Enkel wat Gradus gebruikt.
import pg from 'pg'; import { userInfo } from 'node:os'; import { execFileSync } from 'node:child_process'; import { randomUUID, createHash } from 'node:crypto'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const WORTEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
pg.types.setTypeParser(20, Number); pg.types.setTypeParser(1184, x => new Date(x).toISOString()); pg.types.setTypeParser(1082, x => x);
const q = n => '"' + String(n).replace(/"/g, '""') + '"', b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
export async function bouw(naam = 'gradus_test_' + process.pid) {
  execFileSync(path.join(WORTEL, 'tests/db/bouw.sh'), { env: { ...process.env, GRADUS_TESTDB: naam }, stdio: 'pipe' });
  const kl = new pg.Client({ host: process.env.PGHOST || '/var/run/postgresql', user: process.env.PGUSER || userInfo().username, database: naam }); await kl.connect(); let keten = Promise.resolve();
  const na = werk => { const p = keten.then(werk); keten = p.catch(() => {}); return p; };
  const N = { kl, naam, gebruikers: {}, mails: [], codes: {},
    sql: (t, p) => na(() => kl.query(t, p).then(r => r.rows)),
    // Als een gebruiker, met de rechten die hij in het echt ook heeft. id = null: niet aangemeld.
    als: (id, t, p) => na(async () => { await kl.query('begin'); try { await kl.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(id ? { sub: id, role: 'authenticated' } : { role: 'anon' })]); await kl.query(`set local role ${id ? 'authenticated' : 'anon'}`); const r = await kl.query(t, p); await kl.query('commit'); return r.rows; } catch (e) { await kl.query('rollback'); throw e; } }),
    async gebruiker(email, inst = {}, o = {}) {
      const id = randomUUID(); await N.sql('insert into auth.users (id, email, email_confirmed_at, encrypted_password, raw_user_meta_data) values ($1,$2,now(),$3,$4)', [id, email, 'x', { wachtwoord: true }]);
      await N.sql('insert into public.instellingen (user_id, data) values ($1,$2)', [id, { ingesteld: true, akkoord: o.akkoord, niveau: 'secundair', aandeel: 40, naam: email.split('@')[0], ...inst }]); N.gebruikers[email] = id; if (o.beheerder) await N.sql('insert into public.beheerders values ($1)', [id]); return id;
    },
    async koppel(id, sleutel = createHash('sha256').update(randomUUID()).digest('hex')) { await N.sql('insert into public.koppelingen (user_id, hash) values ($1,$2)', [id, createHash('sha256').update(sleutel).digest('hex')]); return sleutel; },
    rpc: (id, naam, p = {}) => N.als(id, ...roep(naam, p)).then(r => r.length === 1 && naam in r[0] ? r[0][naam] : r),
    async stop() { await kl.end(); execFileSync('psql', ['-q', '-d', 'postgres', '-c', `drop database if exists ${naam} with (force)`]); },
    sessie(id, email) { const user = { id, email, aud: 'authenticated', role: 'authenticated', user_metadata: { wachtwoord: true } }; return { access_token: `${b64({ alg: 'none' })}.${b64({ sub: id, exp: 4e9 })}.x`, refresh_token: 'r-' + id, expires_at: 4e9, expires_in: 9e8, token_type: 'bearer', user }; },
    // Een verzoek van supabase-js, extensie of beheerapp beantwoorden.
    async antwoord({ methode, url, kop = {}, lijf }) {
      const u = new URL(url), p = u.pathname, wie = (() => { try { return JSON.parse(Buffer.from(String(kop.authorization || '').split('.')[1], 'base64url')).sub || null; } catch (_) { return null; } })(), ok = (x, status = 200, extra = {}) => ({ status, body: x === undefined ? '' : JSON.stringify(x), headers: { 'content-type': 'application/json', ...extra } });
      try {
        if (p.startsWith('/auth/v1/')) {
          if (p.endsWith('/logout')) return { status: 204, body: '', headers: {} };
          if (p.endsWith('/otp')) { N.mails.push(lijf.email); N.codes[lijf.email] = '12345678'; return ok({}); }
          if (p.endsWith('/verify')) { const e = lijf.email; if (N.codes[e] !== lijf.token) return ok({ code: 403, msg: 'Token has expired or is invalid' }, 403); let id = N.gebruikers[e]; if (!id) { id = randomUUID(); N.gebruikers[e] = id; await N.sql('insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())', [id, e]); } const s = N.sessie(id, e); s.user.user_metadata = (await N.sql('select raw_user_meta_data m from auth.users where id=$1', [id]))[0].m || {}; return ok(s); }
          if (p.endsWith('/token')) { const id = lijf.refresh_token ? lijf.refresh_token.slice(2) : N.gebruikers[lijf.email]; if (!id || lijf.password === 'fout') return ok({ code: 400, msg: 'Invalid login credentials' }, 400); return ok(N.sessie(id, Object.entries(N.gebruikers).find(x => x[1] === id)[0])); }
          if (p.endsWith('/user')) { if (methode === 'PUT') await N.sql(`update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data,'{}') || $2 where id=$1`, [wie, lijf.data || {}]); const r = (await N.sql('select id,email,raw_user_meta_data m from auth.users where id=$1', [wie]))[0]; return r ? ok({ id: r.id, email: r.email, aud: 'authenticated', role: 'authenticated', user_metadata: r.m }) : ok({ code: 401, msg: 'weg' }, 401); }
          return ok({});
        }
        if (p.startsWith('/rest/v1/rpc/')) { const n = p.split('/').at(-1), rijen = await N.als(wie, ...roep(n, lijf || {})); const van = u.searchParams.get('offset'), tot = u.searchParams.get('limit'); if (rijen.length === 1 && Object.keys(rijen[0]).length === 1 && n in rijen[0]) return ok(rijen[0][n] === '' ? null : rijen[0][n]); return ok(van || tot ? rijen.slice(+van || 0, (+van || 0) + (+tot || 1e9)) : rijen); }
        if (p.startsWith('/rest/v1/')) return await tabel(p.split('/').at(-1), methode, u.searchParams, kop, lijf, wie, ok);
        return ok({ fout: 'niet nagemaakt' }, 404);
      } catch (e) { return ok({ message: e.message, code: e.code }, e.code === '42501' ? 403 : 400); }
    } };
  const roep = (n, p) => { const k = Object.keys(p); return [`select * from public.${q(n)}(${k.map((x, i) => `${q(x)} => $${i + 1}`).join(', ')})`, k.map(x => p[x] !== null && typeof p[x] === 'object' && !/^p_alle$/.test(x) ? JSON.stringify(p[x]) : p[x])]; };
  async function tabel(t, methode, zoek, kop, lijf, wie, ok) {
    const waar = [], par = [], op = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
    for (const [k, v] of zoek) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue; const i = v.indexOf('.'), o = v.slice(0, i), w = v.slice(i + 1); if (o === 'in') { par.push(w.slice(1, -1).split(',').map(x => x.replace(/^"|"$/g, ''))); waar.push(`${q(k)}::text = any($${par.length})`); } else if (o === 'is') waar.push(`${q(k)} is ${w === 'null' ? 'null' : w === 'true'}`); else { par.push(w); waar.push(`${q(k)}::text ${op[o]} $${par.length}`); } }
    const W = waar.length ? ' where ' + waar.join(' and ') : '', kol = (zoek.get('select') || '*').split(',').map(x => x === '*' ? '*' : q(x)).join(','), een = /vnd\.pgrst\.object/.test(kop.accept || ''), geef = r => een ? r.length === 1 ? ok(r[0]) : ok({ code: 'PGRST116', details: `The result contains ${r.length} rows`, message: 'JSON object requested, multiple (or no) rows returned' }, 406) : ok(r);
    if (methode === 'GET' || methode === 'HEAD') {
      const or = (zoek.get('order') || '').split(',').filter(Boolean).map(x => { const [k, r] = x.split('.'); return q(k) + (r === 'desc' ? ' desc' : ''); }).join(','), b = kop.range && /(\d+)-(\d+)/.exec(kop.range), lim = zoek.get('limit') ?? (b ? b[2] - b[1] + 1 : null), van = zoek.get('offset') ?? (b ? b[1] : null);
      const r = await N.als(wie, `select ${kol} from public.${q(t)}${W}${or ? ' order by ' + or : ''}${lim ? ' limit ' + +lim : ''}${van ? ' offset ' + +van : ''}`, par), u = een ? geef(r) : ok(r); if (/count=exact/.test(kop.prefer || '')) u.headers['content-range'] = `0-${r.length}/${(await N.als(wie, `select count(*) n from public.${q(t)}${W}`, par))[0].n}`; return u;
    }
    const terug = /return=representation/.test(kop.prefer || '') ? ` returning ${kol}` : '';
    if (methode === 'POST') {
      const l = Array.isArray(lijf) ? lijf : [lijf], k = [...new Set(l.flatMap(x => Object.keys(x)))], K = k.map(q).join(','); let c = '';
      if (/resolution=merge/.test(kop.prefer || '')) { const pk = zoek.get('on_conflict')?.split(',') || (await N.sql(`select a.attname n from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey) where i.indrelid=$1::regclass and i.indisprimary`, ['public.' + t])).map(x => x.n); const z = k.filter(x => !pk.includes(x)); c = ` on conflict (${pk.map(q)}) do ${z.length ? 'update set ' + z.map(x => `${q(x)}=excluded.${q(x)}`).join(',') : 'nothing'}`; }
      const r = await N.als(wie, `insert into public.${q(t)} (${K}) select ${K} from jsonb_populate_recordset(null::public.${q(t)}, $1)${c}${terug}`, [JSON.stringify(l)]); return terug ? geef(r) : ok(undefined, 201);
    }
    if (methode === 'PATCH') { const k = Object.keys(lijf); par.push(JSON.stringify(lijf)); const r = await N.als(wie, `update public.${q(t)} set ${k.map(x => `${q(x)}=(select ${q(x)} from jsonb_populate_record(null::public.${q(t)}, $${par.length}))`).join(',')}${W}${terug}`, par); return terug ? geef(r) : ok(undefined, 204); }
    if (methode === 'DELETE') { const r = await N.als(wie, `delete from public.${q(t)}${W}${terug}`, par); return terug ? geef(r) : ok(undefined, 204); }
    return ok({}, 405);
  }
  return N;
}
