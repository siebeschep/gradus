-- 7: twee tabbladen of toestellen overschrijven elkaar niet meer. De app stuurt enkel wat veranderde (zie nieuw/wijzig.js) en de databank voegt het samen, ook diep in een instelling.
create function intern.pas_in(d jsonb, p jsonb, o jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k jsonb := p->0; rest jsonb := p - 0; l jsonb; i int; n jsonb;
begin
  if jsonb_array_length(p) = 0 then
    if o ? 'x' then return null; end if;
    if o ? 'erbij' or o ? 'weg' then
      select coalesce(jsonb_agg(v order by r), '[]') into l from jsonb_array_elements(case when jsonb_typeof(d) = 'array' then d else '[]' end) with ordinality e(v, r) where not coalesce(o->'weg', '[]') @> jsonb_build_array(v);
      return l || coalesce((select jsonb_agg(v order by r) from jsonb_array_elements(coalesce(o->'erbij', '[]')) with ordinality e(v, r) where not l @> jsonb_build_array(v)), '[]');
    end if;
    return o->'w';
  end if;
  if jsonb_typeof(k) = 'object' then
    l := case when jsonb_typeof(d) = 'array' then d else '[]' end;
    select r::int - 1 into i from jsonb_array_elements(l) with ordinality e(v, r) where v->>'id' = k->>'id' limit 1;
    -- Haalde een ander toestel het element al weg, dan blijft het weg.
    if i is null then return case when jsonb_array_length(rest) > 0 or o ? 'x' then l else l || jsonb_build_array(o->'w') end; end if;
    n := intern.pas_in(l->i, rest, o); return case when n is null then l - i else jsonb_set(l, array[i::text], n) end;
  end if;
  d := case when jsonb_typeof(d) = 'object' then d else '{}' end; n := intern.pas_in(d->(k #>> '{}'), rest, o);
  return case when n is null then d - (k #>> '{}') else d || jsonb_build_object(k #>> '{}', n) end;
end $$;
create function intern.pas_toe(d jsonb, p_ops jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare o jsonb;
begin
  if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops) > 5000 then raise exception 'ongeldig' using errcode = '22023'; end if;
  for o in select * from jsonb_array_elements(p_ops) loop
    if jsonb_typeof(o->'p') is distinct from 'array' or jsonb_array_length(o->'p') not between 1 and 12 or jsonb_typeof(o->'p'->0) <> 'string' or not (o ? 'w' or o ? 'x' or o ? 'erbij' or o ? 'weg') then raise exception 'ongeldig' using errcode = '22023'; end if;
    d := intern.pas_in(d, o->'p', o);
  end loop;
  return d;
end $$;

create function public.wijzig_instellingen(p_ops jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); d jsonb;
begin
  if u is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  insert into public.instellingen (user_id, data) values (u, '{}') on conflict (user_id) do nothing;
  select data into d from public.instellingen where user_id = u for update;
  update public.instellingen set data = intern.pas_toe(coalesce(d, '{}'), p_ops) where user_id = u returning data into d;
  return d;
end $$;
-- Zelfde voor een item. Wat uit Smartschool komt, ligt vast: enkel afvinken en formatief.
create function public.wijzig_item(p_soort text, p_id text, p_ops jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); r public.items; e jsonb;
begin
  if u is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  select * into r from public.items where user_id = u and soort = p_soort and id = p_id for update;
  if not found then raise exception 'Dit bestaat niet meer.' using errcode = 'P0002'; end if;
  if r.bron is not null and exists (select 1 from jsonb_array_elements(p_ops) o where o->'p'->>0 not in ('klaar', 'formatief')) then raise exception 'dit komt uit Smartschool; meld een fout' using errcode = '42501'; end if;
  e := intern.pas_toe(coalesce(r.eigen, '{}'), p_ops); if r.bron is not null then e := nullif(e, '{}'::jsonb); end if;
  update public.items set eigen = e, gezien = case when r.bron is null or e is null then null else coalesce(r.gezien, r.bron) end, bijgewerkt = now() where user_id = u and soort = p_soort and id = p_id returning * into r;
  return jsonb_build_object('eigen', r.eigen, 'gezien', r.gezien, 'bijgewerkt', r.bijgewerkt);
end $$;
revoke all on function intern.pas_in(jsonb, jsonb, jsonb), intern.pas_toe(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.wijzig_instellingen(jsonb), public.wijzig_item(text, text, jsonb) from public, anon;
grant execute on function public.wijzig_instellingen(jsonb), public.wijzig_item(text, text, jsonb) to authenticated;
