-- 23: een geheime link waarmee een andere agenda-app je toetsen en taken leest.
-- De sleutel is 256 bits willekeurig. Enkel jij ziet hem, en enkel de functie 'agenda' kan er iets mee opvragen.
create table public.agenda_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sleutel text not null unique check (sleutel ~ '^[A-Za-z0-9_-]{43}$'),
  gemaakt timestamptz not null default now()
);
alter table public.agenda_links enable row level security;
revoke all on public.agenda_links from public, anon, authenticated;
grant select on public.agenda_links to authenticated;
create policy eigen_link on public.agenda_links for select to authenticated using (user_id = (select auth.uid()));

-- Een link maken. Had je er al een, dan komt er een nieuwe en werkt de oude meteen niet meer.
create function public.agenda_link_maak() returns text language plpgsql security definer set search_path = '' as $$
declare s text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
begin
  if auth.uid() is null or not intern.actief() then raise exception 'Je bent niet aangemeld.' using errcode = '42501'; end if;
  insert into public.agenda_links (user_id, sleutel) values (auth.uid(), s) on conflict (user_id) do update set sleutel = excluded.sleutel, gemaakt = now();
  return s;
end $$;
create function public.agenda_link_weg() returns void language sql security definer set search_path = '' as $$ delete from public.agenda_links where user_id = auth.uid() $$;
revoke all on function public.agenda_link_maak(), public.agenda_link_weg() from public, anon;
grant execute on function public.agenda_link_maak(), public.agenda_link_weg() to authenticated;

-- Wat er achter een link zit: toetsen, examens en taken. Geen punten, berichten, lessen, namen of omschrijvingen. Niets = de link bestaat niet (meer).
create function public.agenda_lees(p_sleutel text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'wie', jsonb_build_object('id', l.user_id, 'school', i.data->>'school', 'niveau', i.data->>'niveau'),
    'items', coalesce((select jsonb_agg(q.x order by q.van) from (
      select w->>'van' as van, jsonb_strip_nulls(jsonb_build_object('id', md5(t.user_id || ':' || t.id), 'eigenVak', t.bron is null or t.eigen ? 'vak', 'bijgewerkt', t.bijgewerkt, 'soort', w->>'soort', 'type', w->>'type', 'afkorting', w->>'afkorting', 'pe', w->>'pe',
        'vak', left(w->>'vak', 120), 'naam', left(w->>'naam', 300), 'lokaal', left(w->>'lokaal', 80), 'van', w->>'van', 'tot', w->>'tot', 'heleDag', w->'heleDag', 'klaar', w->'klaar')) as x
      from public.items t cross join lateral (select coalesce(t.bron, '{}'::jsonb) || coalesce(t.eigen, '{}'::jsonb) as w) z
      where t.user_id = l.user_id and t.soort = 'agenda' and not t.verwijderd
        and (w->>'soort' = 'taak' or w->>'soort' = 'andere' and w->>'type' ~* '^examen$')
        and w->>'van' ~ '^\d{4}-\d\d-\d\d' and left(w->>'van', 10) between to_char(now() - interval '60 days', 'YYYY-MM-DD') and to_char(now() + interval '400 days', 'YYYY-MM-DD')
      order by 1 limit 2000) q), '[]'::jsonb))
  from public.agenda_links l left join public.instellingen i on i.user_id = l.user_id
  where l.sleutel = p_sleutel and not exists (select 1 from auth.users u where u.id = l.user_id and u.banned_until > now())
$$;
revoke all on function public.agenda_lees(text) from public, anon, authenticated;
grant execute on function public.agenda_lees(text) to service_role;
