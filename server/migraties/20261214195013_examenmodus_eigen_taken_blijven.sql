-- Wat je zelf toevoegde, blijft ook tijdens de examens zichtbaar: daarvoor komt de herinnering dus wel.
do $migratie$
declare f text; oud text;
begin
  f := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  oud := f;
  f := replace(f, $a$           and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where doel between r.vanaf and r.tot) then doel := null; end if;
$a$, $b$           and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where doel between r.vanaf and r.tot) then verborgen := true; else verborgen := false; end if;
$b$);
  f := replace(f, $a$from (select coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = u.user_id and soort = 'agenda' and not verwijderd) q
        where w->>'soort' = 'taak' and coalesce(w->>'klaar', 'false') <> 'true' and nullif(w->>'van', '') is not null
          and ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date = doel;$a$, $b$from (select coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w, bron is not null as smartschool from public.items where user_id = u.user_id and soort = 'agenda' and not verwijderd) q
        where w->>'soort' = 'taak' and coalesce(w->>'klaar', 'false') <> 'true' and nullif(w->>'van', '') is not null
          and ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date = doel
          and not (verborgen and smartschool);$b$);
  f := replace(f, 'titels text;', 'titels text; verborgen boolean;');
  if f = oud or f not like '%not (verborgen and smartschool)%' or f not like '%verborgen := true%' or f not like '%verborgen boolean%' then raise exception 'aanpassen mislukt'; end if;
  execute f;
end $migratie$;
