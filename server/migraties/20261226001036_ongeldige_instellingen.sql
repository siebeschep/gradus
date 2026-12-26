-- 6: één ongeldige waarde bij een leerling mag de beheerapp niet platleggen. De databank weigert ze voortaan ook.
create function intern.uuid_of_niets(t text) returns uuid language sql immutable set search_path = '' as $$ select case when t ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then t::uuid end $$;
create function intern.getal_of_niets(t text, van numeric, tot numeric) returns numeric language sql immutable set search_path = '' as $$ select case when t ~ '^\d{1,6}(\.\d{1,6})?$' and t::numeric between van and tot then t::numeric end $$;

create or replace function public.beheer_gebruikers()
returns table(id uuid, email text, naam text, niveau text, school uuid, klas text, jaar text, aandeel integer, aangemaakt timestamptz, actief timestamptz, gekoppeld boolean, geblokkeerd boolean, beheerder boolean)
language plpgsql stable security definer set search_path = '' as $$ begin
  perform public.beheer_controle();
  return query select u.id, u.email::text, left(s.data->>'naam', 60), case when s.data->>'niveau' in ('secundair', 'hogeschool', 'universiteit') then s.data->>'niveau' end,
    intern.uuid_of_niets(s.data->>'school'), left(s.data->>'klas', 60), left(s.data->>'jaar', 60), round(intern.getal_of_niets(s.data->>'aandeel', 0, 100))::integer,
    u.created_at, greatest(u.last_sign_in_at, k.laatst, (select max(i.bijgewerkt) from public.items i where i.user_id = u.id)),
    k.user_id is not null, coalesce(u.banned_until > now(), false), b.user_id is not null
  from auth.users u
  left join public.instellingen s on s.user_id = u.id
  left join public.koppelingen k on k.user_id = u.id
  left join public.beheerders b on b.user_id = u.id
  order by u.created_at desc;
end $$;

-- Enkel wat verandert wordt nagekeken: een oude rij met een vreemde waarde blijft te bewaren.
create function intern.instellingen_controle() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb := case when tg_op = 'UPDATE' then coalesce(old.data, '{}') else '{}'::jsonb end; k text; w jsonb; t text; goed boolean;
begin
  if jsonb_typeof(new.data) <> 'object' then raise exception 'Ongeldige instellingen.' using errcode = '22023'; end if;
  for k, w in select key, value from jsonb_each(new.data) where key in ('naam', 'niveau', 'school', 'klas', 'jaar', 'aandeel', 'sem1', 'sem2', 'thema', 'meld', 'ingesteld') and value is distinct from o->key loop
    t := new.data->>k; if w = 'null'::jsonb then continue; end if;
    goed := case k
      when 'aandeel' then jsonb_typeof(w) = 'number' and intern.getal_of_niets(t, 0, 100) is not null
      when 'school' then t = '' or exists (select 1 from public.scholen s where s.id = intern.uuid_of_niets(t))
      when 'niveau' then t in ('', 'secundair', 'hogeschool', 'universiteit')
      when 'sem1' then t ~ '^(\d{4}-\d\d-\d\d)?$'
      when 'sem2' then t ~ '^(\d{4}-\d\d-\d\d)?$'
      when 'thema' then t in ('', 'licht', 'donker')
      when 'ingesteld' then jsonb_typeof(w) = 'boolean'
      when 'meld' then jsonb_typeof(w) = 'object' and not exists (select 1 from jsonb_each_text(w) m where m.key ~* 'uur$' and m.value <> '' and m.value !~ '^([01]\d|2[0-3]):[0-5]\d$' or m.key in ('taken', 'nieuw', 'studie', 'week', 'tas', 'examen') and m.value not in ('true', 'false') or m.key in ('dagen', 'weekDag') and m.value !~ '^\d{1,2}$')
      else jsonb_typeof(w) = 'string' and length(t) <= 100 end;
    if not coalesce(goed, false) then raise exception 'Ongeldige waarde voor %.', k using errcode = '22023'; end if;
  end loop;
  return new;
end $$;
create trigger instellingen_controle before insert or update on public.instellingen for each row execute function intern.instellingen_controle();
revoke all on function intern.instellingen_controle(), intern.uuid_of_niets(text), intern.getal_of_niets(text, numeric, numeric) from public, anon, authenticated;
