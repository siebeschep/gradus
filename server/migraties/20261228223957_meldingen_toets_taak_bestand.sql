-- Meldingen over nieuwe toetsen, taken en bestanden, en over een toets of taak die verschuift of wegvalt.
-- Er verandert of verdwijnt geen enkele rij. Wie nog niets koos, krijgt ze; wie 'nieuw' uitzette, niet.
create function intern.meld_wil(p_user uuid, p_sleutel text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(i.data->'meld'->>p_sleutel, i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = p_user), true)
    and exists (select 1 from public.koppelingen k where k.user_id = p_user and k.gemaakt < now() - interval '1 hour')
    and intern.aan(p_user, 'meldingen') $$;

create function intern.dag_nl(p date, p_weekdag boolean default true) returns text language sql immutable set search_path = '' as $$
  select case when p_weekdag then (array['maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag','zondag'])[extract(isodow from p)::int] || ' ' else '' end
    || extract(day from p)::int || ' ' || (array['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'])[extract(month from p)::int] $$;

-- De naam van het vak zoals de leerling hem ziet, zonder groepsnummer of haakjes.
create function intern.meld_vak(p_user uuid, p_vak text) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(regexp_replace(regexp_replace(regexp_replace(intern.vaknaam(p_user, (select data from public.instellingen where user_id = p_user), nullif(btrim(p_vak), '')), '\s*\(\d+\)\s*$', ''), '^[{|\[\s]+|[}|\]\s]+$', '', 'g'), '\s*\+\s*en\s+', ' en ', 'i'), '') $$;

-- Is dit een toets, een taak of iets om mee te brengen? Eigen to-do's van de leerling tellen niet.
create function intern.meld_soort(b jsonb) returns text language sql immutable set search_path = '' as $$
  select case when b->>'soort' is distinct from 'taak' or b->>'pe' = 'planned-to-dos' or coalesce(b->>'van', '') !~ '^\d{4}-\d\d-\d\dT' then null
    when coalesce(b->>'type', '') ~* 'toets|proef|examen' or b->>'afkorting' = 'TO' then 'toets'
    when coalesce(b->>'type', '') ~* 'meebreng' or b->>'afkorting' = 'ME' then 'mee' else 'taak' end $$;
create function intern.meld_dag(b jsonb) returns date language sql stable set search_path = '' as $$ select ((b->>'van')::timestamptz at time zone 'Europe/Brussels')::date $$;

create or replace function intern.meld_nieuw() returns trigger language plpgsql security definer set search_path = '' as $$
declare vandaag date := (now() at time zone 'Europe/Brussels')::date;
begin
  begin
    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select q.user_id, 'nieuw', left('Nieuw' || (case when count(*) > 1 then 'e punten' else ' punt' end) || ' voor ' || q.vak, 120), '', 'punten', 'punt:' || md5(string_agg(q.id, ',' order by q.id))
    from (select n.user_id, n.id, coalesce(nullif(n.bron->>'vak', ''), 'een vak') vak from nieuwe n
          where n.soort = 'punt' and n.bron is not null and left(n.bron->>'datum', 10) >= to_char(now() - interval '14 days', 'YYYY-MM-DD')) q
    where exists (select 1 from public.koppelingen k where k.user_id = q.user_id and k.gemaakt < now() - interval '1 hour')
      and coalesce((select (i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = q.user_id), true)
      and intern.aan(q.user_id, 'meldingen') and intern.aan(q.user_id, 'punten')
    group by q.user_id, q.vak
    on conflict do nothing;

    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select n.user_id, 'nieuw', case when count(*) > 1 then count(*) || ' nieuwe berichten' else 'Nieuw bericht' end, '', 'berichten', 'bericht:' || md5(string_agg(n.id, ',' order by n.id))
    from nieuwe n
    where n.soort = 'bericht' and n.bron is not null and coalesce(n.bron->>'ongelezen', 'false') = 'true' and left(n.bron->>'datum', 10) >= to_char(now() - interval '3 days', 'YYYY-MM-DD')
      and exists (select 1 from public.koppelingen k where k.user_id = n.user_id and k.gemaakt < now() - interval '1 hour')
      and coalesce((select coalesce(i.data->'meld'->>'berichten', i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = n.user_id), true)
      and intern.aan(n.user_id, 'meldingen') and intern.aan(n.user_id, 'berichten')
    group by n.user_id
    on conflict do nothing;
  exception when others then raise warning 'meld_nieuw: %', sqlerrm; -- het ophalen mag nooit mislukken door een melding
  end;

  -- Nieuwe toetsen en taken, één melding per vak.
  begin
    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select g.user_id, 'nieuw',
      left((case when g.n = 1 then case g.wat when 'toets' then 'Nieuwe toets' when 'mee' then 'Meebrengen' else 'Nieuwe taak' end
        else case g.wat when 'toets' then g.n || ' nieuwe toetsen' when 'mee' then g.n || ' dingen meebrengen' else g.n || ' nieuwe taken' end end) || case when g.vak <> '' then ' voor ' || g.vak else '' end, 120),
      left(case when g.n = 1 then g.een else g.meer || case when g.n > 2 then ' en ' || (g.n - 2) || ' andere' else '' end end, 300), 'agenda', 'nieuw:' || g.wat || ':' || g.sl
    from (select t.user_id, t.wat, t.vak, count(*) n, md5(string_agg(t.id, ',' order by t.id)) sl,
            max(concat_ws(', ', t.naam, intern.dag_nl(t.dag))) een,
            coalesce(string_agg(coalesce(t.naam, intern.dag_nl(t.dag, false)), case when t.n > 2 then ', ' else ' en ' end order by t.nr) filter (where t.nr <= 2), '') meer
          from (select x.*, row_number() over (partition by x.user_id, x.wat, x.vak order by x.dag, x.id) nr, count(*) over (partition by x.user_id, x.wat, x.vak) n
                from (select n.user_id, n.id, intern.meld_soort(n.bron) wat, intern.meld_vak(n.user_id, n.bron->>'vak') vak, nullif(left(btrim(n.bron->>'naam'), 80), '') naam, intern.meld_dag(n.bron) dag
                      from nieuwe n where n.soort = 'agenda' and n.bron is not null and intern.meld_soort(n.bron) is not null and coalesce(n.bron->>'klaar', 'false') <> 'true') x
                where x.dag >= vandaag) t
          group by t.user_id, t.wat, t.vak) g
    where intern.meld_wil(g.user_id, case g.wat when 'toets' then 'toets' else 'taak' end) and intern.aan(g.user_id, 'agenda')
    on conflict do nothing;
  exception when others then raise warning 'meld_nieuw agenda: %', sqlerrm;
  end;

  -- Nieuwe bestanden, één melding per vak. Een oud bestand dat pas nu gevonden wordt, telt niet.
  begin
    insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
    select g.user_id, 'nieuw', left((case when g.n = 1 then 'Nieuw bestand' else g.n || ' nieuwe bestanden' end) || case when g.vak <> '' then ' voor ' || g.vak else '' end, 120),
      left(g.namen || case when g.n > 2 then ' en ' || (g.n - 2) || ' andere' else '' end, 300), 'bestanden', 'nieuw:bestand:' || g.sl
    from (select t.user_id, t.vak, count(*) n, md5(string_agg(t.id, ',' order by t.id)) sl, coalesce(string_agg(t.naam, case when t.n > 2 then ', ' else ' en ' end order by t.nr) filter (where t.nr <= 2), '') namen
          from (select x.*, row_number() over (partition by x.user_id, x.vak order by x.naam, x.id) nr, count(*) over (partition by x.user_id, x.vak) n
                from (select n.user_id, n.id, nullif(left(btrim(n.bron->>'naam'), 80), '') naam,
                        intern.meld_vak(n.user_id, (select v.bron->>'naam' from public.items v where v.user_id = n.user_id and v.soort = 'vak' and v.id = n.bron->>'vak')) vak
                      from nieuwe n where n.soort = 'bestand' and n.bron is not null and left(n.bron->>'datum', 10) >= to_char(now() - interval '14 days', 'YYYY-MM-DD')) x) t
          group by t.user_id, t.vak) g
    where intern.meld_wil(g.user_id, 'bestand') and intern.aan(g.user_id, 'vakken')
    on conflict do nothing;
  exception when others then raise warning 'meld_nieuw bestand: %', sqlerrm;
  end;
  return null;
end $$;

-- Een toets of taak kreeg een andere dag.
create function intern.meld_verschoven() returns trigger language plpgsql security definer set search_path = '' as $$
declare vandaag date := (now() at time zone 'Europe/Brussels')::date;
begin
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select q.user_id, 'nieuw', left(case when count(*) = 1 then concat_ws(' ', case q.wat when 'toets' then 'Toets' else 'Taak' end, nullif(q.vak, ''), 'is verplaatst') else concat_ws(' ', count(*), case q.wat when 'toets' then 'toetsen' else 'taken' end, nullif(q.vak, ''), 'zijn verplaatst') end, 120),
    left(case when count(*) = 1 then max(concat_ws(': ', q.naam, 'van ' || case when date_trunc('month', q.oud) = date_trunc('month', q.nieuw) then extract(day from q.oud)::int::text else intern.dag_nl(q.oud, false) end || ' naar ' || intern.dag_nl(q.nieuw, false)))
      else string_agg(concat_ws(' ', q.naam, 'naar ' || intern.dag_nl(q.nieuw, false)), ', ' order by q.nieuw, q.id) end, 300),
    'agenda', 'anders:' || md5(string_agg(concat_ws(':', q.id, q.oud, q.nieuw), ',' order by q.id))
  from (select n.user_id, n.id, intern.meld_soort(n.bron) wat, intern.meld_vak(n.user_id, n.bron->>'vak') vak, nullif(left(btrim(n.bron->>'naam'), 80), '') naam, intern.meld_dag(o.bron) oud, intern.meld_dag(n.bron) nieuw
        from nieuwe n join oude o on o.user_id = n.user_id and o.soort = n.soort and o.id = n.id
        where n.soort = 'agenda' and not n.verwijderd and n.bron->>'van' is distinct from o.bron->>'van' and intern.meld_soort(n.bron) in ('toets', 'taak') and intern.meld_soort(o.bron) is not null) q
  where q.oud <> q.nieuw and greatest(q.oud, q.nieuw) >= vandaag and intern.meld_wil(q.user_id, 'anders') and intern.aan(q.user_id, 'agenda')
  group by q.user_id, q.wat, q.vak
  on conflict (user_id, sleutel) do update set verzonden = null, gelezen = false, aangemaakt = now() where public.notificaties.aangemaakt < now() - interval '1 hour';
  return null;
exception when others then raise warning 'meld_verschoven: %', sqlerrm; return null;
end $$;
create trigger items_meld_verschoven after update on public.items referencing old table as oude new table as nieuwe for each statement execute function intern.meld_verschoven();

-- Een toets of taak die nog moest komen, staat niet meer op Smartschool. Kreeg ze daar gewoon een nieuw nummer, dan is er al een melding.
create function intern.meld_weg() returns trigger language plpgsql security definer set search_path = '' as $$
declare vandaag date := (now() at time zone 'Europe/Brussels')::date;
begin
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select q.user_id, 'nieuw', left(case when count(*) = 1 then concat_ws(' ', case q.wat when 'toets' then 'Toets' else 'Taak' end, nullif(q.vak, ''), 'valt weg') else concat_ws(' ', count(*), case q.wat when 'toets' then 'toetsen' else 'taken' end, nullif(q.vak, ''), 'vallen weg') end, 120),
    left(case when count(*) = 1 then max(concat_ws(', ', q.naam, intern.dag_nl(q.dag))) else string_agg(coalesce(q.naam, intern.dag_nl(q.dag, false)), ', ' order by q.dag, q.id) end, 300), 'agenda', 'weg:' || md5(string_agg(q.id || ':' || q.dag, ',' order by q.id))
  from (select o.user_id, o.id, o.bron, intern.meld_soort(o.bron) wat, intern.meld_vak(o.user_id, o.bron->>'vak') vak, nullif(left(btrim(o.bron->>'naam'), 80), '') naam, intern.meld_dag(o.bron) dag
        from oude o where o.soort = 'agenda' and o.bron is not null and not o.verwijderd and intern.meld_soort(o.bron) in ('toets', 'taak')
          and (intern.meld_soort(o.bron) = 'toets' or coalesce(o.eigen->>'klaar', o.bron->>'klaar', 'false') <> 'true')) q
  where q.dag >= vandaag and exists (select 1 from auth.users a where a.id = q.user_id) and intern.meld_wil(q.user_id, 'anders') and intern.aan(q.user_id, 'agenda')
    and not exists (select 1 from public.items i where i.user_id = q.user_id and i.soort = 'agenda' and i.bron->>'vak' is not distinct from q.bron->>'vak' and i.bron->>'naam' is not distinct from q.bron->>'naam' and i.toegevoegd > now() - interval '1 hour')
  group by q.user_id, q.wat, q.vak
  on conflict do nothing;
  return null;
exception when others then raise warning 'meld_weg: %', sqlerrm; return null;
end $$;
create trigger items_meld_weg after delete on public.items referencing old table as oude for each statement execute function intern.meld_weg();
revoke all on function intern.meld_wil(uuid, text), intern.dag_nl(date, boolean), intern.meld_vak(uuid, text), intern.meld_soort(jsonb), intern.meld_dag(jsonb), intern.meld_verschoven(), intern.meld_weg() from public, anon, authenticated;
