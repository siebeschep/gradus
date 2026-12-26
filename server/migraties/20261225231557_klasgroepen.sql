alter table public.groepen alter column eigenaar drop not null, add column school uuid references public.scholen(id) on delete set null, add column klas text check (char_length(klas) <= 40);
alter table public.groepen add constraint groepen_eigenaar_of_klas check (eigenaar is not null or klas is not null);
create unique index groepen_school_klas on public.groepen (school, klas) where klas is not null;

create table public.klas_aanvragen (
  groep_id uuid not null references public.groepen(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  naam text not null check (char_length(naam) between 1 and 40),
  klas text not null check (char_length(klas) <= 60),
  status text not null default 'wacht' check (status in ('wacht','geweigerd','toegelaten','ingetrokken')),
  aangemaakt timestamptz not null default now(),
  beslist_op timestamptz,
  primary key (groep_id, user_id)
);
create index klas_aanvragen_user on public.klas_aanvragen (user_id);
alter table public.klas_aanvragen enable row level security;
revoke all on public.klas_aanvragen from anon, authenticated;
grant select on public.klas_aanvragen to authenticated;
create policy ka_lees on public.klas_aanvragen for select to authenticated using (user_id = (select auth.uid()) or (status = 'wacht' and intern.lid_van(groep_id)));
alter publication supabase_realtime add table public.klas_aanvragen;

create table intern.klas_log (user_id uuid not null references auth.users(id) on delete cascade, op timestamptz not null default now());
create index klas_log_user on intern.klas_log (user_id, op);

-- 5 btcsw-1 en 5BTCSW1 zijn dezelfde klas. Demo-accounts hebben een eigen naamruimte en komen zo nooit in een echte klas.
create function intern.klas_sleutel(p_user uuid, p_klas text) returns text language sql stable security definer set search_path to '' as $$
  select case when s = '' then null else (case when exists (select 1 from public.demo_accounts d where d.user_id = p_user) then 'demo:' else '' end) || left(s, 30) end
  from (select regexp_replace(upper(coalesce(p_klas, '')), '[^A-Z0-9]', '', 'g') s) q $$;

create function public.klas_info(p_school uuid, p_klas text) returns integer language sql stable security definer set search_path to '' as $$
  select case when auth.uid() is null then null else (select count(*)::int from public.groep_leden l join public.groepen g on g.id = l.groep_id where g.school = p_school and g.klas = intern.klas_sleutel(auth.uid(), p_klas) and l.user_id <> auth.uid()) end $$;

create function public.klas_vraag(p_wissel boolean default false) returns json language plpgsql security definer set search_path to '' as $$
declare ik uuid := auth.uid(); d jsonb; s uuid; k text; toon text; wie text; g public.groepen; a public.klas_aanvragen;
begin
  if ik is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where id = ik and banned_until > now()) then raise exception 'Je account is geblokkeerd.'; end if;
  if not intern.aan(ik, 'groepen') then raise exception 'Groepen staan uit.'; end if;
  select data into d from public.instellingen where user_id = ik;
  if coalesce(d->>'niveau', '') <> 'secundair' then raise exception 'Klasgroepen zijn er enkel voor het secundair.'; end if;
  select id into s from public.scholen where id::text = d->>'school';
  k := intern.klas_sleutel(ik, d->>'klas');
  if s is null or k is null then raise exception 'Kies eerst je school en je klas.'; end if;
  toon := left(upper(regexp_replace(trim(d->>'klas'), '\s+', ' ', 'g')), 60);
  wie := left(coalesce(nullif(trim(d->>'naam'), ''), 'Iemand'), 40);
  insert into public.profielen (user_id, naam) values (ik, wie) on conflict (user_id) do update set naam = excluded.naam;
  perform pg_advisory_xact_lock(hashtextextended(s::text || k, 0));

  select * into g from public.groepen where school = s and klas = k;
  if g.id is not null then
    if exists (select 1 from public.groep_leden where groep_id = g.id and user_id = ik) then return json_build_object('status', 'lid', 'groep', g.id); end if;
    select * into a from public.klas_aanvragen where groep_id = g.id and user_id = ik;
    if a.status = 'wacht' then return json_build_object('status', 'wacht', 'groep', g.id); end if;
    if a.status = 'geweigerd' and a.beslist_op > now() - interval '1 day' then return json_build_object('status', 'geweigerd', 'groep', g.id, 'opnieuw', a.beslist_op + interval '1 day'); end if;
  end if;
  if (select count(*) from intern.klas_log where user_id = ik and op > now() - interval '1 day') >= 5 then raise exception 'Je vroeg vandaag al vaak toegang. Probeer het morgen opnieuw.'; end if;
  insert into intern.klas_log (user_id) values (ik);

  -- Je zit hoogstens in één klasgroep en vraagt er maar één tegelijk.
  update public.klas_aanvragen set status = 'ingetrokken', beslist_op = now() where user_id = ik and status = 'wacht';
  if p_wissel then delete from public.groep_leden l using public.groepen o where o.id = l.groep_id and o.klas is not null and l.user_id = ik; end if;

  if g.id is null then
    insert into public.groepen (naam, soort, code, eigenaar, school, klas) values (toon, 'klas', upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8)), null, s, k) returning * into g;
    insert into public.groep_leden (groep_id, user_id, rol) values (g.id, ik, 'lid');
    return json_build_object('status', 'lid', 'groep', g.id, 'eerste', true);
  end if;
  insert into public.klas_aanvragen (groep_id, user_id, naam, klas) values (g.id, ik, wie, g.naam)
  on conflict (groep_id, user_id) do update set status = 'wacht', naam = excluded.naam, klas = excluded.klas, aangemaakt = now(), beslist_op = null;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select l.user_id, 'chat', left(g.naam, 120), wie || ' wil bij de klas', 'groepen', 'klasvraag:' || g.id || ':' || ik
  from public.groep_leden l where l.groep_id = g.id and not l.stil
    and not exists (select 1 from public.blokkades b where b.user_id = l.user_id and b.geblokkeerd = ik)
    and intern.aan(l.user_id, 'groepen') and intern.aan(l.user_id, 'meldingen')
  on conflict (user_id, sleutel) do update set verzonden = null, gelezen = false, tekst = excluded.tekst, aangemaakt = now() where public.notificaties.aangemaakt < now() - interval '1 day';
  return json_build_object('status', 'wacht', 'groep', g.id);
end $$;

create function public.klas_antwoord(p_groep uuid, p_user uuid, p_ja boolean) returns text language plpgsql security definer set search_path to '' as $$
declare a public.klas_aanvragen;
begin
  if auth.uid() is null or not exists (select 1 from public.groepen where id = p_groep and klas is not null) or not intern.lid_van(p_groep) then raise exception 'niet toegestaan' using errcode = '42501'; end if;
  select * into a from public.klas_aanvragen where groep_id = p_groep and user_id = p_user for update;
  if a is null or a.status <> 'wacht' then return coalesce(a.status, 'weg'); end if;
  if p_ja and exists (select 1 from auth.users where id = p_user and banned_until > now()) then raise exception 'Dit account is geblokkeerd.'; end if;
  if p_ja then
    insert into public.groep_leden (groep_id, user_id, rol) values (p_groep, p_user, 'lid') on conflict do nothing;
    if intern.aan(p_user, 'meldingen') then
      insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel) values (p_user, 'chat', left(a.klas, 120), 'Je bent toegelaten tot je klas.', 'groepen', 'klasja:' || p_groep)
      on conflict (user_id, sleutel) do update set verzonden = null, gelezen = false, aangemaakt = now();
    end if;
  end if;
  update public.klas_aanvragen set status = case when p_ja then 'toegelaten' else 'geweigerd' end, beslist_op = now() where groep_id = p_groep and user_id = p_user;
  delete from public.notificaties where sleutel = 'klasvraag:' || p_groep || ':' || p_user;
  return case when p_ja then 'toegelaten' else 'geweigerd' end;
end $$;

create function public.klas_intrek() returns void language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'niet aangemeld' using errcode = '42501'; end if;
  delete from public.notificaties n using public.klas_aanvragen a where a.user_id = auth.uid() and a.status = 'wacht' and n.sleutel = 'klasvraag:' || a.groep_id || ':' || a.user_id;
  update public.klas_aanvragen set status = 'ingetrokken', beslist_op = now() where user_id = auth.uid() and status = 'wacht';
end $$;

-- Een klasgroep zonder leden verdwijnt. Anders komt de volgende vanzelf binnen bij oude berichten.
create function intern.klas_leeg() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.groep_leden where groep_id = old.groep_id) then delete from public.groepen where id = old.groep_id and klas is not null; end if;
  return null;
end $$;
create trigger klas_leeg after delete on public.groep_leden for each row execute function intern.klas_leeg();

-- Via een code: een demo-account niet in een echte klas en een echt account niet in een demo-klas. Toelaten via de code sluit een open vraag af.
create or replace function public.groep_toetreden(p_code text) returns json language plpgsql security definer set search_path to '' as $$
declare g public.groepen; begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 select * into g from public.groepen where code=upper(trim(p_code));
 if g.id is null then raise exception 'Deze code bestaat niet.'; end if;
 if g.klas is not null and (g.klas like 'demo:%') <> exists(select 1 from public.demo_accounts d where d.user_id=auth.uid()) then raise exception 'Deze code bestaat niet.'; end if;
 if g.soort='prive' and (select count(*) from public.groep_leden where groep_id=g.id)>=2 and not exists(select 1 from public.groep_leden where groep_id=g.id and user_id=auth.uid()) then raise exception 'Deze privéchat is al vol.'; end if;
 insert into public.groep_leden(groep_id,user_id) values (g.id,auth.uid()) on conflict do nothing;
 update public.klas_aanvragen set status='toegelaten', beslist_op=now() where groep_id=g.id and user_id=auth.uid() and status='wacht';
 return json_build_object('id',g.id,'naam',g.naam,'soort',g.soort); end $$;

revoke all on function public.klas_info(uuid, text), public.klas_vraag(boolean), public.klas_antwoord(uuid, uuid, boolean), public.klas_intrek() from public, anon;
grant execute on function public.klas_info(uuid, text), public.klas_vraag(boolean), public.klas_antwoord(uuid, uuid, boolean), public.klas_intrek() to authenticated;
revoke all on function intern.klas_sleutel(uuid, text), intern.klas_leeg() from public, anon, authenticated;
