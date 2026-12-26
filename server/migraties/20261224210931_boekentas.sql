do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.schakelaars'::regclass and pg_get_constraintdef(oid) like '%functie = ANY%';
  execute format('alter table public.schakelaars drop constraint %I', c);
  select conname into c from pg_constraint where conrelid='public.notificaties'::regclass and pg_get_constraintdef(oid) like '%soort = ANY%';
  execute format('alter table public.notificaties drop constraint %I', c);
end $$;
alter table public.schakelaars add constraint schakelaars_functie_check check (functie in ('punten','agenda','berichten','vakken','focus','streak','aftellen','notities','grafieken','doelen','halen','melden','meldingen','examens','boekentas'));
alter table public.notificaties add constraint notificaties_soort_check check (soort in ('taken','nieuw','studie','week','beheer','examen','admin','chat','boekentas'));

-- Zelfde regels als vaknaam.js: (2), spaties, streepjes en accenten tellen niet mee.
create or replace function intern.vaksleutel(p text) returns text language sql immutable set search_path to '' as $f$
  select coalesce(nullif(regexp_replace(lower(normalize(regexp_replace(coalesce(p,''), '\s*\(\d+\)\s*$', ''), NFD)), '[^a-z0-9+]', '', 'g'), ''), lower(btrim(coalesce(p,'')))) $f$;
create or replace function intern.vaknaam(p_user uuid, p_data jsonb, p_naam text) returns text language sql stable security definer set search_path to '' as $f$
  select coalesce((select v.naar from public.vaknamen v where v.sleutel = intern.vaksleutel(p_naam)
    and (v.bereik = 'iedereen' or v.bereik = 'gebruiker' and v.doel = p_user::text or v.bereik = 'school' and v.doel = p_data->>'school' or v.bereik = 'niveau' and v.doel = coalesce(p_data->>'niveau','secundair'))
    order by array_position(array['gebruiker','school','niveau','iedereen'], v.bereik) limit 1), p_naam) $f$;

-- De inhoud van de boekentas voor één dag: elk vak één keer, met je vaste spullen erachter. Null = geen melding nodig.
create or replace function intern.boekentas(p_user uuid, p_data jsonb, p_dag date) returns text language sql stable security definer set search_path to '' as $f$
  with lessen as (
    select coalesce(eigen->>'vak', intern.vaknaam(p_user, p_data, bron->>'vak')) naam, bron->>'vak' oud, (w->>'van')::timestamptz van
    from (select bron, eigen, coalesce(bron,'{}'::jsonb) || coalesce(eigen,'{}'::jsonb) w from public.items where user_id = p_user and soort = 'agenda' and not verwijderd) i
    where w->>'soort' = 'les' and coalesce(w->>'heleDag','false') <> 'true' and nullif(w->>'van','') is not null and nullif(w->>'vak','') is not null
      and ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date = p_dag),
  vakken as (select distinct on (intern.vaksleutel(naam)) regexp_replace(naam, '\s*\(\d+\)\s*$', '') naam, van,
      coalesce(p_data->'boekentas'->'spullen'->intern.vaksleutel(naam), p_data->'boekentas'->'spullen'->intern.vaksleutel(oud)) s
    from lessen order by intern.vaksleutel(naam), van)
  select case when intern.vrij(p_user, p_data, p_dag) or (p_data->'boekentas'->'af'->>'dag' = p_dag::text and p_data->'boekentas'->'af'->>'klaar' = 'true') then null
    else (select string_agg(naam || coalesce(' (' || nullif((select string_agg(x, ', ') from jsonb_array_elements_text(case when jsonb_typeof(s->'l') = 'array' then s->'l' else '[]'::jsonb end) x), '') || ')', ''), ', ' order by van)
      from vakken where coalesce(s->>'geen','false') <> 'true') end $f$;
revoke all on function intern.vaksleutel(text), intern.vaknaam(uuid,jsonb,text), intern.boekentas(uuid,jsonb,date) from public, anon, authenticated;

-- Voeg de boekentas toe aan de bestaande planner en toon daar de nieuwe vaknamen.
do $$ declare d text; o text; begin
  d := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  o := '      uur := coalesce(nullif(m->>''studieUur'', ''''), ''19:00'')::time;';
  if position(o in d) = 0 or position('concat_ws('': '', nullif(w->>''vak'', '''')' in d) = 0 or position('eigen, ''{}''::jsonb) w, bron is not null as smartschool' in d) = 0 then raise exception 'planner anders dan verwacht'; end if;
  d := replace(d, 'concat_ws('': '', nullif(w->>''vak'', '''')', 'concat_ws('': '', nullif(vaknaam_, '''')');
  d := replace(d, 'eigen, ''{}''::jsonb) w, bron is not null as smartschool', 'eigen, ''{}''::jsonb) w, coalesce(eigen->>''vak'', intern.vaknaam(u.user_id, u.data, bron->>''vak'')) vaknaam_, bron is not null as smartschool');
  d := replace(d, o, '      uur := coalesce(nullif(m->>''tasUur'', ''''), ''19:00'')::time;
      if coalesce((m->>''tas'')::boolean, true) and t >= uur and t - uur < interval ''3 hours'' and intern.aan(u.user_id, ''agenda'') and intern.aan(u.user_id, ''boekentas'')
         and not (intern.aan(u.user_id, ''examens'') and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where vandaag + 1 between r.vanaf and r.tot)) then
        lijst := intern.boekentas(u.user_id, u.data, vandaag + 1);
        if lijst is not null then
          insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
          values (u.user_id, ''boekentas'', ''Maak je boekentas voor morgen'', left(lijst, 300), ''vandaag'', ''tas:'' || (vandaag + 1)) on conflict do nothing;
        end if;
      end if;

' || o);
  execute d;
end $$;
