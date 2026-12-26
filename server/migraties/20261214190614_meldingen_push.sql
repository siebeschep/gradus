create extension if not exists pg_cron;
create extension if not exists pg_net;

-- geheimen: buiten de API, enkel voor de server
create schema if not exists intern;
revoke all on schema intern from public, anon, authenticated;
create table intern.geheim (naam text primary key, waarde text not null);
alter table intern.geheim enable row level security;
insert into intern.geheim values ('cron', encode(extensions.gen_random_bytes(32), 'hex'));

create table public.push_abonnementen (
  endpoint text primary key check (length(endpoint) <= 800 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  toestel text not null default '' check (length(toestel) <= 80),
  aangemaakt timestamptz not null default now());
create index on public.push_abonnementen (user_id);
alter table public.push_abonnementen enable row level security;
revoke all on public.push_abonnementen from anon, authenticated;
grant select, delete on public.push_abonnementen to authenticated;
create policy eigen_lezen on public.push_abonnementen for select to authenticated using (user_id = (select auth.uid()));
create policy eigen_wissen on public.push_abonnementen for delete to authenticated using (user_id = (select auth.uid()));

create table public.notificaties (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  soort text not null check (soort in ('taken','nieuw','studie','week','beheer')),
  titel text not null check (length(titel) <= 120),
  tekst text not null default '' check (length(tekst) <= 500),
  scherm text not null default 'vandaag' check (length(scherm) <= 30),
  sleutel text not null check (length(sleutel) <= 200),
  aangemaakt timestamptz not null default now(),
  gelezen boolean not null default false,
  verzonden timestamptz,
  unique (user_id, sleutel));
create index on public.notificaties (user_id, aangemaakt desc);
create index on public.notificaties (aangemaakt) where verzonden is null;
alter table public.notificaties enable row level security;
revoke all on public.notificaties from anon, authenticated;
grant select, delete on public.notificaties to authenticated;
grant update (gelezen) on public.notificaties to authenticated;
create policy eigen_lezen on public.notificaties for select to authenticated using (user_id = (select auth.uid()));
create policy eigen_gelezen on public.notificaties for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy eigen_wissen on public.notificaties for delete to authenticated using (user_id = (select auth.uid()));

alter table public.schakelaars drop constraint schakelaars_functie_check;
alter table public.schakelaars add constraint schakelaars_functie_check check (functie in ('punten','agenda','berichten','vakken','focus','streak','aftellen','notities','grafieken','doelen','halen','melden','meldingen'));

create function public.push_aanmelden(p_endpoint text, p_p256dh text, p_auth text, p_toestel text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  if (select count(*) from public.push_abonnementen where user_id = auth.uid() and endpoint <> p_endpoint) >= 20 then raise exception 'te veel toestellen'; end if;
  insert into public.push_abonnementen (endpoint, user_id, p256dh, auth, toestel) values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(coalesce(p_toestel, ''), 80))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, toestel = excluded.toestel;
end $$;
revoke execute on function public.push_aanmelden from public, anon;
grant execute on function public.push_aanmelden to authenticated;

create function public.push_sleutel() returns text language sql stable security definer set search_path = '' as $$
  select waarde from intern.geheim where naam = 'vapid_publiek' $$;
revoke execute on function public.push_sleutel from public, anon;
grant execute on function public.push_sleutel to authenticated;

-- enkel voor de verzendfunctie (service_role)
create function public.push_geheimen() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(naam, waarde), '{}'::jsonb) from intern.geheim $$;
create function public.push_zet_sleutels(p_publiek text, p_prive text) returns void language sql security definer set search_path = '' as $$
  insert into intern.geheim values ('vapid_publiek', p_publiek), ('vapid_prive', p_prive) on conflict (naam) do nothing $$;
create function public.push_wachtrij() returns table (titel text, tekst text, scherm text, id bigint, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  with m as (
    update public.notificaties n set verzonden = now()
    where n.id in (select x.id from public.notificaties x where x.verzonden is null and x.aangemaakt > now() - interval '1 day' order by x.id limit 500 for update skip locked)
    returning n.id, n.user_id, n.titel, n.tekst, n.scherm)
  select m.titel, m.tekst, m.scherm, m.id, a.endpoint, a.p256dh, a.auth from m join public.push_abonnementen a on a.user_id = m.user_id $$;
revoke execute on function public.push_geheimen, public.push_zet_sleutels, public.push_wachtrij from public, anon, authenticated;
grant execute on function public.push_geheimen, public.push_zet_sleutels, public.push_wachtrij to service_role;

-- staat een onderdeel aan voor deze gebruiker? gebruiker gaat voor niveau, niveau voor iedereen
create function intern.aan(p_user uuid, p_functie text) returns boolean language sql stable set search_path = '' as $$
  select coalesce(
    (select stand from public.schakelaars where bereik = 'gebruiker' and doel = p_user::text and functie = p_functie),
    (select stand from public.schakelaars where bereik = 'niveau' and functie = p_functie and doel = coalesce((select data->>'niveau' from public.instellingen where user_id = p_user), 'secundair')),
    (select stand from public.schakelaars where bereik = 'iedereen' and functie = p_functie), 'aan') = 'aan' $$;

create function intern.plan_meldingen(p_nu timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  u record; m jsonb; nu timestamp; vandaag date; t time; doel date; n int; lijst text; uur time; dagen int; geleerd int;
begin
  nu := p_nu at time zone 'Europe/Brussels'; vandaag := nu::date; t := nu::time;
  if coalesce((select onderhoud from public.app_info limit 1), false) then return; end if;
  for u in select i.user_id, i.data from public.instellingen i join auth.users a on a.id = i.user_id
           where i.data->>'ingesteld' = 'true' and (a.banned_until is null or a.banned_until < now()) loop
    begin
      if not intern.aan(u.user_id, 'meldingen') then continue; end if;
      m := coalesce(u.data->'meld', '{}'::jsonb);

      uur := coalesce(nullif(m->>'uur', ''), '16:00')::time;
      dagen := least(14, greatest(0, coalesce((m->>'dagen')::int, 1)));
      if coalesce((m->>'taken')::boolean, true) and t >= uur and t - uur < interval '3 hours' and intern.aan(u.user_id, 'agenda') then
        doel := vandaag + dagen;
        select count(*), string_agg(concat_ws(': ', nullif(w->>'vak', ''), nullif(w->>'naam', '')), ' · ') into n, lijst
        from (select coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = u.user_id and soort = 'agenda' and not verwijderd) q
        where w->>'soort' = 'taak' and coalesce(w->>'klaar', 'false') <> 'true' and nullif(w->>'van', '') is not null
          and ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date = doel;
        if n > 0 then
          insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel) values (u.user_id, 'taken',
            (case dagen when 0 then 'Vandaag' when 1 then 'Morgen' else 'Over ' || dagen || ' dagen' end) || ': ' || n || (case when n = 1 then ' taak of toets' else ' taken en toetsen' end),
            left(coalesce(lijst, ''), 300), 'agenda', 'taken:' || doel) on conflict do nothing;
        end if;
      end if;

      uur := coalesce(nullif(m->>'studieUur', ''), '19:00')::time;
      if coalesce((m->>'studie')::boolean, true) and t >= uur and t - uur < interval '3 hours' and intern.aan(u.user_id, 'focus')
         and not exists (select 1 from public.activiteit where user_id = u.user_id and dag = vandaag and soort = 'taak')
         and coalesce((select sum(seconden) from public.activiteit where user_id = u.user_id and dag = vandaag and soort = 'focus'), 0) < 900 then
        insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
        values (u.user_id, 'studie', 'Nog niets geleerd vandaag', '15 minuten focus houdt je streak vast.', 'focus', 'studie:' || vandaag) on conflict do nothing;
      end if;

      uur := coalesce(nullif(m->>'weekUur', ''), '17:00')::time;
      if coalesce((m->>'week')::boolean, true) and extract(isodow from vandaag) = coalesce((m->>'weekDag')::int, 7) and t >= uur and t - uur < interval '3 hours' then
        select count(*) into n from (select coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = u.user_id and soort = 'agenda' and not verwijderd) q
        where w->>'soort' = 'taak' and coalesce(w->>'klaar', 'false') <> 'true' and nullif(w->>'van', '') is not null
          and ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date between vandaag + 1 and vandaag + 7;
        select coalesce(sum(seconden), 0) / 60 into geleerd from public.activiteit where user_id = u.user_id and soort = 'focus' and dag > vandaag - 7;
        insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel) values (u.user_id, 'week', 'Je weekoverzicht',
          'Komende week: ' || n || (case when n = 1 then ' taak of toets' else ' taken en toetsen' end) || '. Afgelopen 7 dagen geleerd: ' || geleerd || ' min.', 'vandaag', 'week:' || vandaag) on conflict do nothing;
      end if;
    exception when others then raise warning 'meldingen %: %', u.user_id, sqlerrm; -- een rare instelling mag de rest niet tegenhouden
    end;
  end loop;
  delete from public.notificaties where aangemaakt < now() - interval '60 days';
end $$;

-- nieuw punt of bericht uit Smartschool (zonder het punt of de inhoud te tonen)
create function intern.meld_nieuw() returns trigger language plpgsql security definer set search_path = '' as $$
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
      and coalesce((select (i.data->'meld'->>'nieuw')::boolean from public.instellingen i where i.user_id = n.user_id), true)
      and intern.aan(n.user_id, 'meldingen') and intern.aan(n.user_id, 'berichten')
    group by n.user_id
    on conflict do nothing;
  exception when others then raise warning 'meld_nieuw: %', sqlerrm; -- het ophalen mag nooit mislukken door een melding
  end;
  return null;
end $$;
create trigger items_meld_nieuw after insert on public.items referencing new table as nieuwe for each statement execute function intern.meld_nieuw();

create function public.beheer_meld(p_bereik text, p_doel text, p_titel text, p_tekst text default '', p_scherm text default 'vandaag') returns int
language plpgsql security definer set search_path = '' as $$
declare v int; s text := 'beheer:' || gen_random_uuid();
begin
  if not public.is_beheerder() then raise exception 'geen beheerder' using errcode = '42501'; end if;
  if p_bereik not in ('iedereen', 'niveau', 'school', 'gebruiker') or length(trim(p_titel)) < 1 then raise exception 'ongeldige melding'; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select a.id, 'beheer', left(trim(p_titel), 120), left(coalesce(p_tekst, ''), 500), coalesce(nullif(p_scherm, ''), 'vandaag'), s
  from auth.users a left join public.instellingen i on i.user_id = a.id
  where p_bereik = 'iedereen'
     or p_bereik = 'niveau' and coalesce(i.data->>'niveau', 'secundair') = p_doel
     or p_bereik = 'school' and i.data->>'school' = p_doel
     or p_bereik = 'gebruiker' and a.id::text = p_doel;
  get diagnostics v = row_count;
  return v;
end $$;
revoke execute on function public.beheer_meld from public, anon;
grant execute on function public.beheer_meld to authenticated;

-- elke minuut: herinneringen klaarzetten en, als er iets te versturen is, de verzendfunctie roepen
select cron.schedule('gradus-meldingen', '* * * * *', $$
  select intern.plan_meldingen();
  select net.http_post(url := 'https://ngcmkmyybqgtjmcjgpjo.supabase.co/functions/v1/meldingen',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select waarde from intern.geheim where naam = 'cron')), body := '{}'::jsonb)
  where exists (select 1 from public.notificaties where verzonden is null and aangemaakt > now() - interval '1 day')
     or not exists (select 1 from intern.geheim where naam = 'vapid_publiek');
$$);
