create table public.items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  soort text not null check (soort in ('punt','agenda','bericht','vak','bestand')),
  id text not null check (length(id) <= 200),
  bron jsonb,
  eigen jsonb,
  gezien jsonb,
  verwijderd boolean not null default false,
  bijgewerkt timestamptz not null default now(),
  primary key (user_id, soort, id)
);
create table public.instellingen (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'
);
create table public.koppelingen (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  hash text not null unique,
  gemaakt timestamptz not null default now(),
  laatst timestamptz
);
alter table public.items enable row level security;
alter table public.instellingen enable row level security;
alter table public.koppelingen enable row level security;
create policy eigen_items on public.items for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy eigen_instellingen on public.instellingen for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy eigen_koppeling on public.koppelingen for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- De extensie schrijft enkel via deze functie, met een koppelsleutel. Ze wijzigt enkel de Smartschool-versie (bron).
create function public.gradus_sync(p_sleutel text, p_soort text, p_items jsonb, p_alle text[] default null, p_vanaf text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_n integer := 0;
begin
  select user_id into v_user from public.koppelingen where hash = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex');
  if v_user is null then raise exception 'ongeldige koppeling' using errcode = '28000'; end if;
  if p_soort not in ('punt','agenda','bericht','vak','bestand') or jsonb_typeof(p_items) <> 'array'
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

  -- Wat in Smartschool verdwenen is (bv. geschrapte les), gaat weg, tenzij je het zelf aanpaste.
  if p_alle is not null then
    delete from public.items where user_id = v_user and soort = p_soort and bron is not null and eigen is null
      and not verwijderd and id <> all(p_alle) and (p_vanaf is null or bron->>'van' >= p_vanaf);
  end if;
  update public.koppelingen set laatst = now() where user_id = v_user;
  return v_n;
end $$;
revoke all on function public.gradus_sync(text,text,jsonb,text[],text) from public;
grant execute on function public.gradus_sync(text,text,jsonb,text[],text) to anon, authenticated;

create function public.gradus_verwijder_account() returns void language sql security definer set search_path = '' as
$$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.gradus_verwijder_account() from public, anon;
grant execute on function public.gradus_verwijder_account() to authenticated;
