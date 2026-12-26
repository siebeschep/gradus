-- Wat uit Smartschool komt, kan een gebruiker niet zelf wijzigen; enkel afvinken (klaar).
create function public.items_vast() returns trigger language plpgsql set search_path = '' as
$$
begin
  if current_user not in ('authenticated','anon') then return coalesce(new, old); end if; -- sync en beheer lopen via eigen functies
  if tg_op = 'INSERT' then
    if new.bron is not null then raise exception 'alleen de extensie voegt Smartschool-gegevens toe' using errcode = '42501'; end if;
  elsif tg_op = 'DELETE' then
    if old.bron is not null then raise exception 'dit komt uit Smartschool; meld een fout' using errcode = '42501'; end if;
  elsif old.bron is not null or new.bron is not null then
    if new.bron is distinct from old.bron or new.verwijderd is distinct from old.verwijderd
       or new.soort <> old.soort or new.id <> old.id or new.user_id <> old.user_id
       or (coalesce(new.eigen, '{}'::jsonb) - 'klaar') is distinct from (coalesce(old.eigen, '{}'::jsonb) - 'klaar') then
      raise exception 'dit komt uit Smartschool; meld een fout' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger items_vast before insert or update or delete on public.items for each row execute function public.items_vast();

create table public.meldingen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  soort text not null default '' check (soort in ('','punt','agenda','bericht','vak','bestand')),
  item_id text not null default '' check (length(item_id) <= 200),
  titel text not null default '' check (length(titel) <= 200),
  tekst text not null check (length(btrim(tekst)) between 3 and 1000),
  status text not null default 'open' check (status in ('open','klaar')),
  antwoord text not null default '' check (length(antwoord) <= 500),
  aangemaakt timestamptz not null default now()
);
alter table public.meldingen enable row level security;
create function public.open_meldingen() returns bigint language sql stable security definer set search_path = '' as
$$ select count(*) from public.meldingen where user_id = auth.uid() and status = 'open' $$;
create policy meldingen_lezen on public.meldingen for select to authenticated using (user_id = (select auth.uid()) or (select public.is_beheerder()));
create policy meldingen_maken on public.meldingen for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open' and antwoord = '' and public.open_meldingen() < 20);
create policy meldingen_wijzigen on public.meldingen for update to authenticated using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
create policy meldingen_wissen on public.meldingen for delete to authenticated using ((select public.is_beheerder()));

-- Beheer van gegevens: alles behalve berichten; een bericht enkel als de gebruiker er een open melding over deed.
create function public.beheer_mag(p_user uuid, p_soort text, p_id text) returns boolean language sql stable security definer set search_path = '' as
$$ select public.is_beheerder() and (p_soort in ('punt','agenda','vak','bestand')
     or (p_soort = 'bericht' and exists (select 1 from public.meldingen m where m.user_id = p_user and m.soort = 'bericht' and m.item_id = p_id and m.status = 'open'))) $$;

create function public.beheer_items(p_user uuid, p_soort text)
returns table (id text, bron jsonb, eigen jsonb, verwijderd boolean) language plpgsql stable security definer set search_path = '' as
$$ begin
  perform public.beheer_controle();
  return query select i.id, i.bron, i.eigen, i.verwijderd from public.items i
    where i.user_id = p_user and i.soort = p_soort and public.beheer_mag(p_user, i.soort, i.id);
end $$;

create function public.beheer_pas_item(p_user uuid, p_soort text, p_id text, p_eigen jsonb, p_verwijderd boolean) returns void
language plpgsql security definer set search_path = '' as
$$
declare v_bron jsonb;
begin
  perform public.beheer_controle();
  if not public.beheer_mag(p_user, p_soort, p_id) then raise exception 'geen toegang' using errcode = '42501'; end if;
  if pg_column_size(p_eigen) > 100000 then raise exception 'te veel gegevens'; end if;
  select bron into v_bron from public.items where user_id = p_user and soort = p_soort and id = p_id;
  if not found then
    insert into public.items (user_id, soort, id, eigen) values (p_user, p_soort, p_id, p_eigen);
  elsif p_verwijderd and v_bron is null then
    delete from public.items where user_id = p_user and soort = p_soort and id = p_id;
  else
    update public.items set eigen = nullif(p_eigen, '{}'::jsonb), verwijderd = p_verwijderd,
      gezien = case when p_verwijderd or nullif(p_eigen, '{}'::jsonb) is not null then bron end, bijgewerkt = now()
      where user_id = p_user and soort = p_soort and id = p_id;
  end if;
end $$;

revoke execute on function public.items_vast(), public.open_meldingen(), public.beheer_mag(uuid, text, text), public.beheer_items(uuid, text), public.beheer_pas_item(uuid, text, text, jsonb, boolean) from public, anon;
grant execute on function public.open_meldingen(), public.beheer_items(uuid, text), public.beheer_pas_item(uuid, text, text, jsonb, boolean) to authenticated;
