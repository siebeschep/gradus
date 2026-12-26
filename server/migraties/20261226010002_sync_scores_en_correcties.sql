-- 4: een ingevulde score wordt nooit vervangen door een lege, wat de extensie ook stuurt. Geldt ook voor extensie 0.9.0.
-- Eén plek die bepaalt wat er van een nieuwe versie uit Smartschool bewaard wordt.
create function intern.bron_na_sync(p_soort text, oud jsonb, nieuw jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select nieuw
    || case when coalesce(nieuw->>'tekst', '') = '' and coalesce(oud->>'tekst', '') <> '' then jsonb_build_object('tekst', oud->>'tekst') else '{}'::jsonb end
    || case when p_soort = 'punt' and coalesce(trim(nieuw->>'score'), '') = '' and coalesce(trim(oud->>'score'), '') <> '' then jsonb_build_object('score', oud->>'score') else '{}'::jsonb end $$;

-- 5: verandert een veld in Smartschool nadat de beheerder het verbeterde, dan wint de nieuwe waarde, per veld.
-- Afvinken en formatief zijn keuzes van de leerling en blijven altijd staan.
create function intern.eigen_na_sync(oud jsonb, nieuw jsonb, eigen jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_object_agg(k, v) from jsonb_each(coalesce(eigen, '{}'::jsonb)) e(k, v)
  where k in ('klaar', 'formatief') or nieuw->k is not distinct from oud->k $$;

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
  update public.koppelingen set laatst = now() where user_id = v_user;
  return v_n;
end $$;
revoke all on function intern.bron_na_sync(text, jsonb, jsonb), intern.eigen_na_sync(jsonb, jsonb, jsonb) from public, anon, authenticated;
