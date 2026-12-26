create table public.activiteit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  soort text not null check (soort in ('focus','taak')),
  begon timestamptz not null default now(),
  dag date not null,
  seconden int not null default 0 check (seconden between 0 and 86400),
  vak text not null default '' check (length(vak) <= 200),
  titel text not null default '' check (length(titel) <= 300),
  item_id text not null default '' check (length(item_id) <= 300)
);
create index activiteit_user on public.activiteit (user_id, dag);
create unique index activiteit_taak_eenmaal on public.activiteit (user_id, item_id) where soort = 'taak';

create table public.notities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vak_id text not null check (length(vak_id) <= 300),
  titel text not null default '' check (length(titel) <= 200),
  tekst text not null default '' check (length(tekst) <= 20000),
  bijgewerkt timestamptz not null default now()
);
create index notities_user on public.notities (user_id, vak_id);

create table public.notitie_fotos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notitie_id uuid not null references public.notities(id) on delete cascade,
  data text not null check (length(data) <= 700000 and data like 'data:image/jpeg;base64,%'),
  gemaakt timestamptz not null default now()
);
create index notitie_fotos_notitie on public.notitie_fotos (notitie_id);
create index notitie_fotos_user on public.notitie_fotos (user_id);

alter table public.activiteit enable row level security;
alter table public.notities enable row level security;
alter table public.notitie_fotos enable row level security;
-- Enkel de gebruiker zelf; ook de beheerder kan hier niet bij.
create policy eigen_activiteit on public.activiteit for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy eigen_notities on public.notities for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy eigen_fotos on public.notitie_fotos for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.notities n where n.id = notitie_id and n.user_id = (select auth.uid())));
revoke all on public.activiteit, public.notities, public.notitie_fotos from anon;

create function public.gradus_grens() returns trigger language plpgsql set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= tg_argv[0]::int then raise exception 'Je hebt het maximum bereikt. Verwijder eerst iets.'; end if;
  return new;
end $$;
revoke execute on function public.gradus_grens() from public, anon, authenticated;
create trigger grens before insert on public.activiteit for each row execute function public.gradus_grens('20000');
create trigger grens before insert on public.notities for each row execute function public.gradus_grens('1000');
create trigger grens before insert on public.notitie_fotos for each row execute function public.gradus_grens('200');

create table public.schakelaars (
  bereik text not null check (bereik in ('iedereen','niveau','gebruiker')),
  doel text not null default '' check (length(doel) <= 60),
  functie text not null check (functie in ('punten','agenda','berichten','vakken','focus','streak','aftellen','notities','grafieken','doelen','halen','melden')),
  stand text not null check (stand in ('aan','weg','grijs')),
  primary key (bereik, doel, functie)
);
alter table public.schakelaars enable row level security;
revoke all on public.schakelaars from anon;
create policy schakelaars_lezen on public.schakelaars for select to authenticated
  using (bereik <> 'gebruiker' or doel = (select auth.uid())::text or (select is_beheerder()));
create policy schakelaars_toevoegen on public.schakelaars for insert to authenticated with check ((select is_beheerder()));
create policy schakelaars_wijzigen on public.schakelaars for update to authenticated using ((select is_beheerder())) with check ((select is_beheerder()));
create policy schakelaars_wissen on public.schakelaars for delete to authenticated using ((select is_beheerder()));

alter table public.app_info add column onderhoud boolean not null default false,
  add column onderhoud_tekst text not null default '' check (length(onderhoud_tekst) <= 500);
