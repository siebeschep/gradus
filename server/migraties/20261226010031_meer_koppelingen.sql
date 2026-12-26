-- 15: hoogstens 5 computers per account, elk met een eigen sleutel. Bestaande koppelingen blijven zoals ze zijn.
alter table public.koppelingen drop constraint koppelingen_pkey;
alter table public.koppelingen drop constraint koppelingen_hash_key;
alter table public.koppelingen add primary key (hash);
create index koppelingen_user on public.koppelingen (user_id);
alter table public.koppelingen add column naam text check (length(naam) <= 60);

create function intern.koppel_grens() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('koppel' || new.user_id, 0));
  if (select count(*) from public.koppelingen where user_id = new.user_id and hash <> new.hash) >= 5 then raise exception 'Je hebt al 5 computers gekoppeld. Verwijder er eerst een bij Profiel, Smartschool.' using errcode = '22023'; end if;
  return new;
end $$;
revoke all on function intern.koppel_grens() from public, anon, authenticated;
create trigger koppel_grens before insert on public.koppelingen for each row execute function intern.koppel_grens();

-- Koppel je dezelfde browser opnieuw, dan vervangt de nieuwe sleutel de vorige.
create function public.koppel(p_hash text, p_naam text default null, p_vorige text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not intern.actief() then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'ongeldig' using errcode = '22023'; end if;
  delete from public.koppelingen where user_id = auth.uid() and hash = p_vorige;
  insert into public.koppelingen (user_id, hash, naam) values (auth.uid(), p_hash, left(p_naam, 60));
end $$;
revoke all on function public.koppel(text, text, text) from public, anon; grant execute on function public.koppel(text, text, text) to authenticated;

create or replace function public.beheer_gebruikers()
returns table(id uuid, email text, naam text, niveau text, school uuid, klas text, jaar text, aandeel integer, aangemaakt timestamptz, actief timestamptz, gekoppeld boolean, geblokkeerd boolean, beheerder boolean)
language plpgsql stable security definer set search_path = '' as $$ begin
  perform public.beheer_controle();
  return query select u.id, u.email::text, left(s.data->>'naam', 60), case when s.data->>'niveau' in ('secundair', 'hogeschool', 'universiteit') then s.data->>'niveau' end,
    intern.uuid_of_niets(s.data->>'school'), left(s.data->>'klas', 60), left(s.data->>'jaar', 60), round(intern.getal_of_niets(s.data->>'aandeel', 0, 100))::integer,
    u.created_at, greatest(u.last_sign_in_at, k.laatst, (select max(i.bijgewerkt) from public.items i where i.user_id = u.id)),
    k.n > 0, coalesce(u.banned_until > now(), false), b.user_id is not null
  from auth.users u
  left join public.instellingen s on s.user_id = u.id
  cross join lateral (select count(*) n, max(x.laatst) laatst from public.koppelingen x where x.user_id = u.id) k
  left join public.beheerders b on b.user_id = u.id
  order by u.created_at desc;
end $$;

-- Enkel de computer die ophaalde, krijgt het nieuwe tijdstip.
create or replace function public.gradus_sync(p_sleutel text, p_soort text, p_items jsonb, p_alle text[] default null, p_vanaf text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_n integer := 0; r record;
begin
  select user_id into v_user from public.koppelingen where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  if v_user is null then raise exception 'ongeldige koppeling' using errcode = '28000'; end if;
  if p_soort not in ('punt','agenda','bericht','vak','bestand','rapport') or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) > 500 or pg_column_size(p_items) > 4000000 then
    raise exception 'ongeldige gegevens';
  end if;
  if (select count(*) from public.items where user_id = v_user) > 30000 then raise exception 'te veel gegevens'; end if;

  -- Verbeteringen van de beheerder die nu vervallen: de beheerder krijgt per item één melding.
  for r in
    select i.id, coalesce(nullif(i.bron->>'titel', ''), nullif(i.bron->>'naam', ''), i.bron->>'vak', '') wat,
      string_agg(e.k || ': ' || left(coalesce(i.eigen->>e.k, ''), 40) || ' wordt ' || left(coalesce(n.b->>e.k, ''), 40), ', ' order by e.k) t, md5(string_agg(e.k || (n.b->>e.k), '' order by e.k)) m
    from jsonb_array_elements(p_items) x
    join public.items i on i.user_id = v_user and i.soort = p_soort and i.id = x->>'id' and i.bron is not null and i.eigen is not null
    cross join lateral (select intern.bron_na_sync(p_soort, i.bron, x->'bron') b) n
    cross join lateral jsonb_object_keys(i.eigen) e(k)
    where jsonb_typeof(x->'bron') = 'object' and e.k not in ('klaar', 'formatief') and n.b->e.k is distinct from i.bron->e.k
    group by i.id, i.bron
  loop
    perform intern.meld_beheerders('Verbetering vervallen: Smartschool veranderde', concat_ws(', ', (select nullif(data->>'naam', '') from public.instellingen where user_id = v_user), nullif(r.wat, ''), r.t), 'admin:gebruikers', left('vervallen:' || v_user || ':' || p_soort || ':' || md5(r.id) || ':' || r.m, 200));
  end loop;

  insert into public.items as i (user_id, soort, id, bron)
  select v_user, p_soort, x->>'id', x->'bron' from jsonb_array_elements(p_items) x
  where coalesce(x->>'id', '') <> '' and jsonb_typeof(x->'bron') = 'object'
  on conflict (user_id, soort, id) do update
    set bron = intern.bron_na_sync(p_soort, i.bron, excluded.bron), bijgewerkt = now(),
        eigen = intern.eigen_na_sync(i.bron, intern.bron_na_sync(p_soort, i.bron, excluded.bron), i.eigen),
        gezien = case when coalesce(intern.eigen_na_sync(i.bron, intern.bron_na_sync(p_soort, i.bron, excluded.bron), i.eigen), '{}'::jsonb) - 'klaar' - 'formatief' = '{}'::jsonb and not i.verwijderd then null else i.gezien end
    where i.bron is distinct from intern.bron_na_sync(p_soort, i.bron, excluded.bron);
  get diagnostics v_n = row_count;

  if p_alle is not null then
    delete from public.items where user_id = v_user and soort = p_soort and bron is not null and eigen is null
      and not verwijderd and id <> all(p_alle) and (p_vanaf is null or bron->>'van' >= p_vanaf);
  end if;
  update public.koppelingen set laatst = now() where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  return v_n;
end $$;
