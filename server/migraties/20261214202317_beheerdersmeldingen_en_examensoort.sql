alter table public.notificaties drop constraint notificaties_soort_check;
alter table public.notificaties add constraint notificaties_soort_check check (soort = any (array['taken','nieuw','studie','week','beheer','examen','admin']));

-- toestellen die enkel via de beheerapp zijn aangemeld, krijgen enkel beheerdersmeldingen
alter table public.push_abonnementen add column enkel_admin boolean not null default false;

create or replace function public.push_aanmelden(p_endpoint text, p_p256dh text, p_auth text, p_toestel text default '')
 returns void language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  if (select count(*) from public.push_abonnementen where user_id = auth.uid() and endpoint <> p_endpoint) >= 20 then raise exception 'te veel toestellen'; end if;
  insert into public.push_abonnementen (endpoint, user_id, p256dh, auth, toestel) values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(coalesce(p_toestel, ''), 80))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, toestel = excluded.toestel, enkel_admin = false;
end $$;

create or replace function public.push_aanmelden_beheer(p_endpoint text, p_p256dh text, p_auth text, p_toestel text default '')
 returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_beheerder() then raise exception 'geen toegang' using errcode = '42501'; end if;
  insert into public.push_abonnementen (endpoint, user_id, p256dh, auth, toestel, enkel_admin) values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(coalesce(p_toestel, ''), 80), true)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke execute on function public.push_aanmelden_beheer(text, text, text, text) from public, anon;
grant execute on function public.push_aanmelden_beheer(text, text, text, text) to authenticated;

create or replace function public.push_wachtrij()
 returns table(titel text, tekst text, scherm text, id bigint, endpoint text, p256dh text, auth text)
 language sql security definer set search_path to '' as $$
  with m as (
    update public.notificaties n set verzonden = now()
    where n.id in (select x.id from public.notificaties x where x.verzonden is null and x.aangemaakt > now() - interval '1 day' order by x.id limit 500 for update skip locked)
    returning n.id, n.user_id, n.titel, n.tekst, n.scherm, n.soort)
  select m.titel, m.tekst, m.scherm, m.id, a.endpoint, a.p256dh, a.auth
  from m join public.push_abonnementen a on a.user_id = m.user_id and (not a.enkel_admin or m.soort = 'admin') $$;

-- meldingen voor de beheerder
create or replace function intern.meld_beheerders(p_titel text, p_tekst text, p_scherm text, p_sleutel text)
 returns void language sql security definer set search_path to '' as $$
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select b.user_id, 'admin', left(p_titel, 120), left(coalesce(p_tekst, ''), 500), p_scherm, p_sleutel from public.beheerders b
  on conflict do nothing $$;

create or replace function intern.admin_trigger() returns trigger language plpgsql security definer set search_path to '' as $$
declare wie text;
begin
  begin
    if tg_table_name = 'meldingen' then
      select nullif(data->>'naam', '') into wie from public.instellingen where user_id = new.user_id;
      perform intern.meld_beheerders('Fout gemeld', concat_ws(': ', wie, nullif(new.titel, '')), 'admin:meldingen', 'fout:' || new.id);
    elsif tg_table_name = 'scholen' then
      if new.status = 'wacht' then
        perform intern.meld_beheerders('Nieuwe school om goed te keuren', concat_ws(' · ', new.naam, nullif(new.gemeente, '')), 'admin:scholen', 'school:' || new.id);
      end if;
    elsif new.data->>'ingesteld' = 'true' and (tg_op = 'INSERT' or coalesce(old.data->>'ingesteld', '') <> 'true')
          and not exists (select 1 from public.beheerders where user_id = new.user_id) then
      perform intern.meld_beheerders('Nieuwe gebruiker', concat_ws(' · ', nullif(new.data->>'naam', ''), nullif(new.data->>'niveau', '')), 'admin:gebruikers', 'gebruiker:' || new.user_id);
    end if;
  exception when others then raise warning 'beheerdersmelding: %', sqlerrm; -- de actie van de gebruiker gaat altijd door
  end;
  return new;
end $$;
create trigger admin_melding after insert on public.meldingen for each row execute function intern.admin_trigger();
create trigger admin_school after insert on public.scholen for each row execute function intern.admin_trigger();
create trigger admin_gebruiker after insert or update on public.instellingen for each row execute function intern.admin_trigger();

-- examens: de soort "Examen" telt altijd, ook buiten een examenperiode
do $$
declare d text;
begin
  select pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure) into d;
  d := replace(d, E'\n         and exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where vandaag + 1 between r.vanaf and r.tot) then', ' then');
  d := replace(d, 'where x.dag = vandaag + 1 order by', 'where x.dag = vandaag + 1 and (x.echt or exists (select 1 from intern.examenbereiken(u.user_id, u.data) r where x.dag between r.vanaf and r.tot)) order by');
  if position('x.echt' in d) = 0 then raise exception 'plan_meldingen niet aangepast'; end if;
  drop function intern.examenitems(uuid, jsonb) cascade;
  create function intern.examenitems(p_user uuid, p_data jsonb)
   returns table(dag date, begin timestamptz, vak text, naam text, lokaal text, echt boolean)
   language sql stable security definer set search_path to '' as $f$
    select (q.van at time zone 'Europe/Brussels')::date, q.van, q.w->>'vak', q.w->>'naam', q.w->>'lokaal',
           q.w->>'soort' = 'andere' and lower(coalesce(q.w->>'type', '')) = 'examen'
    from (select id, w, nullif(w->>'van', '')::timestamptz as van
          from (select id, coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = p_user and soort = 'agenda' and not verwijderd) x) q
    where q.van is not null
      and not coalesce(p_data->'examen'->'verberg', '[]'::jsonb) ? q.id::text
      and ((q.w->>'soort' = 'taak' and (coalesce(q.w->>'type', '') ~* 'toets|proef|examen' or q.w->>'afkorting' = 'TO'))
        or (q.w->>'soort' = 'andere' and lower(coalesce(q.w->>'type', '')) = 'examen')
        or (q.w->>'soort' = 'les' and coalesce(q.w->>'vak', '') <> '' and coalesce(q.w->>'naam', '') ~* '^\s*(proefwerk|examen)(en)?\y'))
  $f$;
  execute d;
end $$;
