-- 1. "Nog niets geleerd vandaag" komt niet meer in het weekend of de vakantie, tenzij er binnen twee dagen een toets of examen is.
-- 2. Haalt de extensie twee schooldagen niets op, dan krijgt de leerling één seintje. Er verandert of verdwijnt geen enkele rij.
create function intern.studiedag(p_user uuid, p_data jsonb, p_dag date) returns boolean language sql stable security definer set search_path = '' as $$
  select (extract(isodow from p_dag) < 6 and not intern.vrij(p_user, p_data, p_dag))
    or exists (select 1 from intern.examenitems(p_user, p_data) e where e.dag between p_dag + 1 and p_dag + 2 and not intern.vrij(p_user, p_data, e.dag)) $$;

create function intern.plan_stil(p_user uuid, p_data jsonb, p_nu timestamp) returns void language plpgsql security definer set search_path = '' as $$
declare v_laatst date; m jsonb := coalesce(p_data->'meld', '{}'::jsonb); alles boolean := coalesce((m->>'nieuw')::boolean, true);
begin
  if p_nu::time < '16:00' or p_nu::time >= '19:00' or coalesce(p_data->>'niveau', 'secundair') <> 'secundair' or exists (select 1 from public.demo_accounts where user_id = p_user) then return; end if;
  -- Wie alles over Smartschool uitzette, krijgt ook dit niet.
  if not (alles or coalesce((m->>'berichten')::boolean, alles) or coalesce((m->>'toets')::boolean, alles) or coalesce((m->>'taak')::boolean, alles) or coalesce((m->>'bestand')::boolean, alles) or coalesce((m->>'anders')::boolean, alles)) then return; end if;
  select (max(coalesce(laatst, gemaakt)) at time zone 'Europe/Brussels')::date into v_laatst from public.koppelingen where user_id = p_user;
  if v_laatst is null or v_laatst < p_nu::date - 30 then return; end if;
  if (select count(*) from generate_series(v_laatst + 1, p_nu::date, interval '1 day') d where extract(isodow from d) < 6 and not intern.vrij(p_user, p_data, d::date)) < 2 then return; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  values (p_user, 'nieuw', 'Niets nieuws sinds ' || intern.dag_nl(v_laatst), 'Open Chrome op je laptop en meld je aan bij Smartschool. Dan is Gradus weer helemaal bij.', 'smartschool', 'stil:' || v_laatst) on conflict do nothing;
end $$;
revoke all on function intern.studiedag(uuid, jsonb, date), intern.plan_stil(uuid, jsonb, timestamp) from public, anon, authenticated;

do $do$
declare d text; n text; a text := 'and intern.aan(u.user_id, ''focus'')'; b text := '      uur := coalesce(nullif(m->>''weekUur'', ''''), ''17:00'')::time;';
begin
  d := pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure);
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 or (length(d) - length(replace(d, b, ''))) / length(b) <> 1 then raise exception 'plan_meldingen ziet er anders uit dan verwacht'; end if;
  n := replace(replace(d, a, a || ' and intern.studiedag(u.user_id, u.data, vandaag)'), b, '      perform intern.plan_stil(u.user_id, u.data, nu);' || chr(10) || chr(10) || b);
  execute n;
end $do$;
