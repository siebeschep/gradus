-- 8: wie uit een groep gezet wordt, komt er niet meer in met een code tot de eigenaar dat toestaat. De groep krijgt meteen een nieuwe code.
create table public.groep_geweerd (groep_id uuid not null references public.groepen(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, naam text not null default 'Iemand', op timestamptz not null default now(), primary key (groep_id, user_id));
create index groep_geweerd_user on public.groep_geweerd (user_id);
alter table public.groep_geweerd enable row level security;
revoke all on public.groep_geweerd from anon, authenticated; grant select on public.groep_geweerd to authenticated;
create policy ge_lees on public.groep_geweerd for select to authenticated using (intern.groep_eigenaar(groep_id) or (select public.is_beheerder()));

create function intern.lid_uitgezet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Zelf vertrokken, of de hele groep of het account ging weg: dan is er niets te weren.
  if auth.uid() is null or auth.uid() = old.user_id or not exists (select 1 from public.groepen where id = old.groep_id) or not exists (select 1 from auth.users where id = old.user_id) then return null; end if;
  insert into public.groep_geweerd (groep_id, user_id, naam) values (old.groep_id, old.user_id, coalesce((select left(naam, 40) from public.profielen where user_id = old.user_id), 'Iemand')) on conflict (groep_id, user_id) do update set naam = excluded.naam, op = now();
  update public.groepen set code = upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8)) where id = old.groep_id;
  return null;
end $$;
revoke all on function intern.lid_uitgezet() from public, anon, authenticated;
-- De naam bepaalt de volgorde: dit moet vóór klas_leeg.
create trigger a_lid_uitgezet after delete on public.groep_leden for each row execute function intern.lid_uitgezet();

create function public.groep_laat_toe(p_groep uuid, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not intern.groep_eigenaar(p_groep) and not public.is_beheerder() then raise exception 'niet toegestaan' using errcode = '42501'; end if;
  delete from public.groep_geweerd where groep_id = p_groep and user_id = p_user;
end $$;
revoke all on function public.groep_laat_toe(uuid, uuid) from public, anon; grant execute on function public.groep_laat_toe(uuid, uuid) to authenticated;

create or replace function public.groep_toetreden(p_code text) returns json language plpgsql security definer set search_path = '' as $$
declare g public.groepen; begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 select * into g from public.groepen where code=upper(trim(p_code));
 if g.id is null then raise exception 'Deze code bestaat niet.'; end if;
 if g.klas is not null and (g.klas like 'demo:%') <> exists(select 1 from public.demo_accounts d where d.user_id=auth.uid()) then raise exception 'Deze code bestaat niet.'; end if;
 if exists (select 1 from public.groep_geweerd w where w.groep_id=g.id and w.user_id=auth.uid()) then raise exception '%', case when g.klas is null then 'Je bent uit deze groep gezet. Enkel wie de groep beheert kan je weer toelaten.' else 'Je bent uit deze klasgroep gezet. Vraag toegang bij Profiel, Mijn gegevens.' end; end if;
 if g.soort='prive' and (select count(*) from public.groep_leden where groep_id=g.id)>=2 and not exists(select 1 from public.groep_leden where groep_id=g.id and user_id=auth.uid()) then raise exception 'Deze privéchat is al vol.'; end if;
 insert into public.groep_leden(groep_id,user_id) values (g.id,auth.uid()) on conflict do nothing;
 update public.klas_aanvragen set status='toegelaten', beslist_op=now() where groep_id=g.id and user_id=auth.uid() and status='wacht';
 return json_build_object('id',g.id,'naam',g.naam,'soort',g.soort); end $$;
-- Een klasgroep heeft geen eigenaar: laat een klasgenoot je opnieuw toe, dan vervalt het ook hier.
create function intern.weer_lid() returns trigger language plpgsql security definer set search_path = '' as $$ begin delete from public.groep_geweerd where groep_id = new.groep_id and user_id = new.user_id; return null; end $$;
revoke all on function intern.weer_lid() from public, anon, authenticated;
create trigger weer_lid after insert on public.groep_leden for each row execute function intern.weer_lid();
