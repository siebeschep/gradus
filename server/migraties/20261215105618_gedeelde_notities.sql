create table public.gedeelde_notities (
  id uuid primary key default gen_random_uuid(),
  groep_id uuid not null references public.groepen(id) on delete cascade,
  door uuid not null references auth.users(id) on delete cascade,
  vak text not null default '' check (length(vak) <= 80),
  titel text not null check (length(titel) <= 200),
  tekst text not null check (length(tekst) <= 20000),
  modus text not null default 'lezen' check (modus in ('lezen','bewerken')),
  aangemaakt timestamptz not null default now(),
  bijgewerkt timestamptz not null default now(),
  bijgewerkt_door uuid
);
create index on public.gedeelde_notities (groep_id);
alter table public.gedeelde_notities enable row level security;
create policy gn_lees on public.gedeelde_notities for select to authenticated using (intern.lid_van(groep_id) and not intern.geblokkeerd(door));
create policy gn_maak on public.gedeelde_notities for insert to authenticated with check (intern.lid_van(groep_id) and door = auth.uid());
create policy gn_pas on public.gedeelde_notities for update to authenticated using (intern.lid_van(groep_id) and (door = auth.uid() or modus = 'bewerken')) with check (intern.lid_van(groep_id));
create policy gn_weg on public.gedeelde_notities for delete to authenticated using (door = auth.uid() or intern.groep_eigenaar(groep_id));
create policy gn_beh on public.gedeelde_notities for all to authenticated using (public.is_beheerder());
revoke update on public.gedeelde_notities from authenticated, anon;
grant update (titel, tekst, modus) on public.gedeelde_notities to authenticated;

create or replace function intern.gn_voor_update() returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  if new.modus <> old.modus and old.door <> auth.uid() then raise exception 'enkel de eigenaar kiest de modus'; end if;
  new.bijgewerkt := clock_timestamp(); new.bijgewerkt_door := auth.uid();
  return new;
end $f$;
revoke all on function intern.gn_voor_update() from public, anon, authenticated;
create trigger gn_voor_update before update on public.gedeelde_notities for each row execute function intern.gn_voor_update();
alter publication supabase_realtime add table public.gedeelde_notities;
