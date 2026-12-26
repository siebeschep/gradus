-- 16: grenzen op grootte en aantal. Gemeten op 26 december 2026: grootste item 5 kB, meeste items bij één account 2105, grootste instellingen 21 kB. De grenzen liggen daar ruim boven.
create function intern.items_grens() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.eigen is not null and length(new.eigen::text) > 50000 or length(new.id) > 300 then raise exception 'Dit is te groot om te bewaren. Maak de tekst korter.' using errcode = '22023'; end if;
  if tg_op = 'INSERT' and new.bron is null and auth.uid() is not null and (select count(*) from public.items where user_id = new.user_id and bron is null) >= 5000 then raise exception 'Je hebt al 5000 eigen items. Verwijder er eerst een paar die je niet meer nodig hebt.' using errcode = '22023'; end if;
  return new;
end $$;
create trigger items_grens before insert or update of eigen on public.items for each row execute function intern.items_grens();
create function intern.instellingen_grens() returns trigger language plpgsql security definer set search_path = '' as $$
begin if length(new.data::text) > 250000 and (tg_op = 'INSERT' or length(new.data::text) > length(old.data::text)) then raise exception 'Je instellingen zijn te groot om te bewaren. Verwijder bijvoorbeeld oude lesnotities.' using errcode = '22023'; end if; return new; end $$;
create trigger instellingen_grens before insert or update on public.instellingen for each row execute function intern.instellingen_grens();
revoke all on function intern.items_grens(), intern.instellingen_grens() from public, anon, authenticated;

-- Synchroniseren: een veel te groot item blijft achterwege, en enkel de computer die ophaalde krijgt het nieuwe tijdstip (15).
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
  if (select count(*) from public.items where user_id = v_user) > 30000 then raise exception 'Je account zit vol: meer dan 30 000 items uit Smartschool.' using errcode = '22023'; end if;

  -- Eén veel te groot item houdt de rest niet tegen: het blijft achterwege en de beheerder weet het.
  if exists (select 1 from jsonb_array_elements(p_items) x where length((x->'bron')::text) > 200000) then
    perform intern.meld_beheerders('Item uit Smartschool te groot', concat_ws(', ', (select nullif(data->>'naam', '') from public.instellingen where user_id = v_user), p_soort), 'admin:gebruikers', 'tegroot:' || v_user || ':' || p_soort || ':' || current_date);
    p_items := (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(p_items) x where length((x->'bron')::text) <= 200000);
  end if;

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

  -- 18: verdween iets in Smartschool, dan ruimen we het ook op als de leerling het enkel afvinkte of formatief maakte.
  if p_alle is not null then
    delete from public.items where user_id = v_user and soort = p_soort and bron is not null and coalesce(eigen, '{}'::jsonb) - 'klaar' - 'formatief' = '{}'::jsonb
      and not verwijderd and id <> all(p_alle) and (p_vanaf is null or bron->>'van' >= p_vanaf);
  end if;
  update public.koppelingen set laatst = now() where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  return v_n;
end $$;
