create table public.beheerders (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.beheerders enable row level security;
revoke all on public.beheerders from anon, authenticated;

create function public.is_beheerder() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.beheerders where user_id = auth.uid()) $$;

create table public.scholen (
  id uuid primary key default gen_random_uuid(),
  naam text not null check (length(btrim(naam)) between 2 and 100),
  afkorting text not null default '' check (length(afkorting) <= 20),
  gemeente text not null default '' check (length(gemeente) <= 60),
  niveau text not null check (niveau in ('secundair','hogeschool','universiteit')),
  dw integer check (dw between 0 and 100),
  status text not null default 'wacht' check (status in ('wacht','goed')),
  door uuid default auth.uid() references auth.users(id) on delete set null,
  aangemaakt timestamptz not null default now()
);
alter table public.scholen enable row level security;

create function public.wachtende_scholen() returns bigint language sql stable security definer set search_path = '' as
$$ select count(*) from public.scholen where door = auth.uid() and status = 'wacht' $$;

create policy scholen_lezen on public.scholen for select to authenticated
  using (status = 'goed' or door = (select auth.uid()) or (select public.is_beheerder()));
create policy scholen_toevoegen on public.scholen for insert to authenticated
  with check ((door = (select auth.uid()) and status = 'wacht' and public.wachtende_scholen() < 5) or (select public.is_beheerder()));
create policy scholen_wijzigen on public.scholen for update to authenticated
  using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
create policy scholen_wissen on public.scholen for delete to authenticated
  using ((select public.is_beheerder()));

-- Beheer: nooit punten, berichten of bestanden van anderen.
create function public.beheer_controle() returns void language plpgsql stable security definer set search_path = '' as
$$ begin if not public.is_beheerder() then raise exception 'geen toegang' using errcode = '42501'; end if; end $$;

create function public.beheer_gebruikers()
returns table (id uuid, email text, naam text, niveau text, school uuid, klas text, jaar text, aandeel integer,
  aangemaakt timestamptz, actief timestamptz, gekoppeld boolean, geblokkeerd boolean, beheerder boolean)
language plpgsql stable security definer set search_path = '' as
$$ begin
  perform public.beheer_controle();
  return query select u.id, u.email::text, s.data->>'naam', s.data->>'niveau',
    case when s.data->>'school' ~ '^[0-9a-f-]{36}$' then (s.data->>'school')::uuid end,
    s.data->>'klas', s.data->>'jaar', round((s.data->>'aandeel')::numeric)::integer,
    u.created_at, greatest(u.last_sign_in_at, k.laatst, (select max(i.bijgewerkt) from public.items i where i.user_id = u.id)),
    k.user_id is not null, coalesce(u.banned_until > now(), false), b.user_id is not null
  from auth.users u
  left join public.instellingen s on s.user_id = u.id
  left join public.koppelingen k on k.user_id = u.id
  left join public.beheerders b on b.user_id = u.id
  order by u.created_at desc;
end $$;

create function public.beheer_pas_gebruiker(p_id uuid, p_velden jsonb) returns void language plpgsql security definer set search_path = '' as
$$ declare v jsonb;
begin
  perform public.beheer_controle();
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v from jsonb_each(p_velden)
    where key in ('naam','niveau','school','klas','jaar','aandeel') and pg_column_size(value) < 500;
  insert into public.instellingen (user_id, data) values (p_id, v)
    on conflict (user_id) do update set data = public.instellingen.data || excluded.data;
end $$;

create function public.beheer_blokkeer(p_id uuid, p_aan boolean) returns void language plpgsql security definer set search_path = '' as
$$ begin
  perform public.beheer_controle();
  if p_id = auth.uid() then raise exception 'je kan jezelf niet blokkeren'; end if;
  update auth.users set banned_until = case when p_aan then now() + interval '100 years' end where id = p_id;
  if p_aan then
    delete from public.koppelingen where user_id = p_id;
    delete from auth.sessions where user_id = p_id;
  end if;
end $$;

create function public.beheer_verwijder(p_id uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin
  perform public.beheer_controle();
  if p_id = auth.uid() then raise exception 'je kan jezelf niet verwijderen'; end if;
  delete from auth.users where id = p_id;
end $$;

create function public.beheer_voeg_samen(p_van uuid, p_naar uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin
  perform public.beheer_controle();
  if p_van = p_naar or not exists (select 1 from public.scholen where id = p_naar) then raise exception 'kies een andere school'; end if;
  update public.instellingen set data = jsonb_set(data, '{school}', to_jsonb(p_naar::text)) where data->>'school' = p_van::text;
  delete from public.scholen where id = p_van;
end $$;

revoke execute on function public.is_beheerder(), public.wachtende_scholen(), public.beheer_controle(), public.beheer_gebruikers(),
  public.beheer_pas_gebruiker(uuid, jsonb), public.beheer_blokkeer(uuid, boolean), public.beheer_verwijder(uuid), public.beheer_voeg_samen(uuid, uuid) from public, anon;
grant execute on function public.is_beheerder(), public.wachtende_scholen(), public.beheer_gebruikers(),
  public.beheer_pas_gebruiker(uuid, jsonb), public.beheer_blokkeer(uuid, boolean), public.beheer_verwijder(uuid), public.beheer_voeg_samen(uuid, uuid) to authenticated;

insert into public.beheerders select id from auth.users where email = 'beheerder@voorbeeld.test';
insert into public.scholen (naam, afkorting, gemeente, niveau, dw, status, door)
  values ('Kardinaal van Roey-Instituut', 'KvRi', 'Vorselaar', 'secundair', 40, 'goed', null);
insert into public.scholen (naam, afkorting, gemeente, niveau, status, door)
select n, a, g, v, 'goed', null from (values
 ('KU Leuven','KUL','Leuven','universiteit'), ('Universiteit Antwerpen','UA','Antwerpen','universiteit'), ('Universiteit Gent','UGent','Gent','universiteit'),
 ('Vrije Universiteit Brussel','VUB','Brussel','universiteit'), ('Universiteit Hasselt','UHasselt','Hasselt','universiteit'),
 ('AP Hogeschool Antwerpen','AP','Antwerpen','hogeschool'), ('Arteveldehogeschool','','Gent','hogeschool'), ('Erasmushogeschool Brussel','EhB','Brussel','hogeschool'),
 ('HOGENT','','Gent','hogeschool'), ('Hogeschool PXL','PXL','Hasselt','hogeschool'), ('Hogeschool VIVES','VIVES','Brugge','hogeschool'),
 ('Howest','','Kortrijk','hogeschool'), ('Karel de Grote Hogeschool','KdG','Antwerpen','hogeschool'), ('LUCA School of Arts','LUCA','Brussel','hogeschool'),
 ('Odisee','','Brussel','hogeschool'), ('Thomas More','TM','Mechelen','hogeschool'), ('UC Leuven-Limburg','UCLL','Leuven','hogeschool'),
 ('Hogere Zeevaartschool Antwerpen','HZS','Antwerpen','hogeschool')) as x(n,a,g,v);
