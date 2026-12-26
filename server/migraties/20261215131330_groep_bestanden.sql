insert into storage.buckets (id, name, public, file_size_limit) values ('groepbestanden','groepbestanden', false, 26214400)
  on conflict (id) do update set public=false, file_size_limit=26214400;

create table public.groep_bestanden (
  id uuid primary key default gen_random_uuid(),
  groep_id uuid not null references public.groepen(id) on delete cascade,
  door uuid not null references auth.users(id) on delete cascade,
  naam text not null check (char_length(naam) between 1 and 200 and lower(naam) !~ '\.(exe|bat|cmd|com|msi|scr|pif|apk|ipa|app|dmg|jar|js|jse|vbs|vbe|wsf|ps1|sh|bin|dll|lnk|reg|hta|cpl|msc|gadget|deb|rpm|appimage|command)$'),
  pad text not null unique check (pad like groep_id::text || '/%'),
  grootte bigint not null check (grootte between 1 and 26214400),
  mime text check (char_length(mime) <= 150),
  bericht_id bigint references public.berichten(id) on delete cascade,
  taak_id uuid references public.groep_taken(id) on delete cascade,
  aangemaakt timestamptz not null default now(),
  check (bericht_id is null or taak_id is null)
);
create index on public.groep_bestanden (groep_id, aangemaakt desc);
create index on public.groep_bestanden (bericht_id) where bericht_id is not null;
create index on public.groep_bestanden (taak_id) where taak_id is not null;
alter table public.groep_bestanden enable row level security;
revoke all on public.groep_bestanden from anon, authenticated;
grant select, insert, delete on public.groep_bestanden to authenticated;

create policy gb_lees on public.groep_bestanden for select to authenticated
  using (intern.lid_van(groep_id) or public.is_beheerder());
create policy gb_nieuw on public.groep_bestanden for insert to authenticated
  with check (door = auth.uid() and intern.lid_van(groep_id)
    and (bericht_id is null or exists (select 1 from public.berichten b where b.id = bericht_id and b.user_id = auth.uid() and b.groep_id = groep_bestanden.groep_id))
    and (taak_id is null or exists (select 1 from public.groep_taken t where t.id = taak_id and t.groep_id = groep_bestanden.groep_id)));
create policy gb_weg on public.groep_bestanden for delete to authenticated
  using (door = auth.uid() or intern.groep_eigenaar(groep_id) or public.is_beheerder());

-- Maximaal 60 bestanden per persoon per dag.
create or replace function intern.gb_limiet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.groep_bestanden where door = new.door and aangemaakt > now() - interval '1 day') >= 60 then
    raise exception 'Je hebt vandaag al veel bestanden toegevoegd. Probeer het morgen opnieuw.';
  end if;
  return new;
end $$;
create trigger gb_limiet before insert on public.groep_bestanden for each row execute function intern.gb_limiet();

-- Opslag: bestanden worden pas echt gewist door de opruimfunctie.
create table intern.bestand_wees (pad text primary key, sinds timestamptz not null default now());
alter table intern.bestand_wees enable row level security;
create or replace function intern.gb_weg() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into intern.bestand_wees (pad) values (old.pad) on conflict do nothing; return old; end $$;
create trigger gb_weg after delete on public.groep_bestanden for each row execute function intern.gb_weg();

create or replace function public.opruim_lijst() returns text[] language sql security definer set search_path = '' as $$
  select coalesce(array_agg(p), '{}') from (
    select pad as p from intern.bestand_wees
    union
    select o.name from storage.objects o where o.bucket_id = 'groepbestanden' and o.created_at < now() - interval '1 day'
      and not exists (select 1 from public.groep_bestanden b where b.pad = o.name)
  ) x $$;
create or replace function public.opruim_klaar(p text[]) returns void language sql security definer set search_path = '' as $$
  delete from intern.bestand_wees where pad = any(p) $$;
revoke all on function public.opruim_lijst(), public.opruim_klaar(text[]) from public, anon, authenticated;
grant execute on function public.opruim_lijst(), public.opruim_klaar(text[]) to service_role;

create policy gb_storage_lees on storage.objects for select to authenticated
  using (bucket_id = 'groepbestanden' and (intern.lid_van(((storage.foldername(name))[1])::uuid) or public.is_beheerder()));
create policy gb_storage_nieuw on storage.objects for insert to authenticated
  with check (bucket_id = 'groepbestanden' and intern.lid_van(((storage.foldername(name))[1])::uuid));

-- Melding bij nieuw bestand in de map (niet in chat of bij een taak: die hebben hun eigen melding).
create or replace function intern.plan_melding() returns trigger language plpgsql security definer set search_path = '' as $$
declare g record; t text; wie uuid := new.door;
begin
  select naam into g from public.groepen where id = new.groep_id;
  if g is null then return new; end if;
  if tg_table_name = 'groep_voorstellen' then
    if tg_op = 'UPDATE' then
      if new.gekozen is null or new.gekozen is not distinct from old.gekozen then return new; end if;
      t := 'Afspraak gekozen: ' || new.titel;
    else t := 'Nieuwe afspraak voorgesteld: ' || new.titel; end if;
  elsif tg_table_name = 'groep_taken' then t := 'Nieuwe taak: ' || new.titel;
  elsif tg_table_name = 'groep_bestanden' then
    if new.bericht_id is not null or new.taak_id is not null then return new; end if;
    t := 'Nieuw bestand: ' || new.naam;
  else t := 'Nieuwe link: ' || new.titel; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select l.user_id, 'chat', left(g.naam, 120), left(t, 500), 'groepen', 'plan:' || tg_table_name || ':' || new.id || ':' || tg_op
  from public.groep_leden l
  where l.groep_id = new.groep_id and l.user_id is distinct from wie and not l.stil
    and not exists (select 1 from public.blokkades b where (b.user_id = l.user_id and b.geblokkeerd = wie) or (b.user_id = wie and b.geblokkeerd = l.user_id))
    and intern.aan(l.user_id, 'groepen') and intern.aan(l.user_id, 'meldingen')
  on conflict (user_id, sleutel) do nothing;
  return new;
exception when others then return new;
end $$;
create trigger plan_m_b after insert on public.groep_bestanden for each row execute function intern.plan_melding();
