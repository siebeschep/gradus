alter table public.items drop constraint if exists items_soort_check;
alter table public.items add constraint items_soort_check check (soort = any (array['punt','agenda','bericht','vak','bestand','rapport']));
create or replace function public.gradus_sync(p_sleutel text, p_soort text, p_items jsonb, p_alle text[] default null, p_vanaf text default null)
 returns integer language plpgsql security definer set search_path to ''
as $function$
declare v_user uuid; v_n integer := 0;
begin
  select user_id into v_user from public.koppelingen where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  if v_user is null then raise exception 'ongeldige koppeling' using errcode = '28000'; end if;
  if p_soort not in ('punt','agenda','bericht','vak','bestand','rapport') or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) > 500 or pg_column_size(p_items) > 4000000 then
    raise exception 'ongeldige gegevens';
  end if;
  if (select count(*) from public.items where user_id = v_user) > 30000 then raise exception 'te veel gegevens'; end if;

  insert into public.items as i (user_id, soort, id, bron)
  select v_user, p_soort, x->>'id', x->'bron' from jsonb_array_elements(p_items) x
  where coalesce(x->>'id', '') <> '' and jsonb_typeof(x->'bron') = 'object'
  on conflict (user_id, soort, id) do update
    set bron = case when coalesce(excluded.bron->>'tekst', '') = '' and coalesce(i.bron->>'tekst', '') <> ''
                    then excluded.bron || jsonb_build_object('tekst', i.bron->>'tekst') else excluded.bron end,
        bijgewerkt = now()
    where i.bron is distinct from excluded.bron;
  get diagnostics v_n = row_count;

  if p_alle is not null then
    delete from public.items where user_id = v_user and soort = p_soort and bron is not null and eigen is null
      and not verwijderd and id <> all(p_alle) and (p_vanaf is null or bron->>'van' >= p_vanaf);
  end if;
  update public.koppelingen set laatst = now() where user_id = v_user;
  return v_n;
end $function$;
