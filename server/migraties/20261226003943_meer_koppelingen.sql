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
