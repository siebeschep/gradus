alter table public.schakelaars drop constraint schakelaars_functie_check;
alter table public.schakelaars add constraint schakelaars_functie_check check (functie in ('punten','agenda','berichten','vakken','focus','streak','aftellen','notities','grafieken','doelen','halen','melden','meldingen','examens'));
alter table public.notificaties drop constraint notificaties_soort_check;
alter table public.notificaties add constraint notificaties_soort_check check (soort in ('taken','nieuw','studie','week','beheer','examen'));

-- Examens van een gebruiker, volgens dezelfde regels als in de app (examen.js).
create or replace function intern.examenitems(p_user uuid, p_data jsonb)
returns table (dag date, begin timestamptz, vak text, naam text, lokaal text)
language sql stable security definer set search_path = '' as $$
  select (q.van at time zone 'Europe/Brussels')::date, q.van, q.w->>'vak', q.w->>'naam', q.w->>'lokaal'
  from (select id, w, nullif(w->>'van', '')::timestamptz as van
        from (select id, coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = p_user and soort = 'agenda' and not verwijderd) x) q
  where q.van is not null
    and not coalesce(p_data->'examen'->'verberg', '[]'::jsonb) ? q.id::text
    and ((q.w->>'soort' = 'taak' and (coalesce(q.w->>'type', '') ~* 'toets|proef|examen' or q.w->>'afkorting' = 'TO'))
      or (q.w->>'soort' = 'les' and coalesce(q.w->>'vak', '') <> '' and coalesce(q.w->>'naam', '') ~* '^\s*(proefwerk|examen)(en)?\y'))
$$;

-- Per examenperiode: vanaf welke dag (het eerste examen) tot en met welke dag.
create or replace function intern.examenbereiken(p_user uuid, p_data jsonb)
returns table (vanaf date, tot date)
language sql stable security definer set search_path = '' as $$
  with agenda as (
    select id::text as id, coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = p_user and soort = 'agenda' and not verwijderd),
  auto as (
    select id as sleutel, (nullif(w->>'van', '')::timestamptz at time zone 'Europe/Brussels')::date as van,
           ((nullif(w->>'tot', '')::timestamptz - interval '1 millisecond') at time zone 'Europe/Brussels')::date as tot
    from agenda where w->>'soort' = 'andere' and coalesce(w->>'naam', '') ~* 'proefwerk|examen'),
  eigen as (
    select x->>'sleutel' as sleutel, nullif(x->>'van', '')::date as van, nullif(x->>'tot', '')::date as tot, coalesce((x->>'uit')::boolean, false) as uit
    from jsonb_array_elements(coalesce(p_data->'examen'->'periodes', '[]'::jsonb)) x),
  periodes as (
    select coalesce(e.van, a.van) as van, coalesce(e.tot, a.tot) as tot
    from auto a left join eigen e on e.sleutel = a.sleutel where a.tot > a.van and not coalesce(e.uit, false)
    union all
    select van, tot from eigen where sleutel like 'eigen-%' and not uit)
  select coalesce((select min(i.dag) from intern.examenitems(p_user, p_data) i where i.dag between p.van and p.tot), p.van), p.tot
  from periodes p where p.van is not null and p.tot is not null
$$;

do $migratie$
declare f text;
begin
  f := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  -- Tijdens de examens geen gewone taakherinnering: die taken zijn verborgen.
  f := replace(f, $a$        doel := vandaag + dagen;
$a$, $b$        doel := vandaag + dagen;
        if coalesce((m->>'examen')::boolean, true) and intern.aan(u.user_id, 'examens')
           and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where doel between r.vanaf and r.tot) then doel := null; end if;
$b$);
  f := replace(f, $a$      uur := coalesce(nullif(m->>'studieUur', ''), '19:00')::time;$a$, $b$      uur := coalesce(nullif(m->>'examenUur', ''), '18:00')::time;
      if coalesce((m->>'examen')::boolean, true) and t >= uur and t - uur < interval '3 hours' and intern.aan(u.user_id, 'examens') and intern.aan(u.user_id, 'agenda')
         and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where vandaag + 1 between r.vanaf and r.tot) then
        select count(*), string_agg(coalesce(nullif(e.vak, ''), e.naam), ', ' order by e.begin),
               string_agg(concat_ws(' · ', coalesce(nullif(e.vak, ''), e.naam), to_char(e.begin at time zone 'Europe/Brussels', 'HH24:MI'), nullif(e.lokaal, '')), ' | ' order by e.begin)
          into n, titels, lijst
        from (select distinct on (coalesce(nullif(x.vak, ''), x.naam)) x.* from intern.examenitems(u.user_id, u.data) x where x.dag = vandaag + 1 order by coalesce(nullif(x.vak, ''), x.naam), x.begin) e;
        if n > 0 then
          insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
          values (u.user_id, 'examen', left('Morgen examen: ' || coalesce(titels, ''), 120), left(coalesce(lijst, ''), 500), 'examens', 'examen:' || (vandaag + 1)) on conflict do nothing;
        end if;
      end if;

      uur := coalesce(nullif(m->>'studieUur', ''), '19:00')::time;$b$);
  f := replace(f, 'n int; lijst text;', 'n int; lijst text; titels text;');
  if f not like '%examenbereiken%' or f not like '%examen:%' or f not like '%titels text%' then raise exception 'aanpassen mislukt'; end if;
  execute f;
end $migratie$;
