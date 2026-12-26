create table public.groepen(id uuid primary key default gen_random_uuid(), naam text not null check (char_length(naam) between 1 and 60), soort text not null check (soort in ('klas','groep','prive')), code text not null unique, eigenaar uuid not null references auth.users on delete cascade, aangemaakt timestamptz default now());
create table public.groep_leden(groep_id uuid references public.groepen on delete cascade, user_id uuid references auth.users on delete cascade, rol text not null default 'lid' check (rol in ('eigenaar','lid')), stil boolean not null default false, sinds timestamptz default now(), primary key(groep_id,user_id));
create table public.profielen(user_id uuid primary key references auth.users on delete cascade, naam text not null check (char_length(naam) between 1 and 40));
create table public.berichten(id bigint generated always as identity primary key, groep_id uuid not null references public.groepen on delete cascade, user_id uuid not null references auth.users on delete cascade, tekst text not null check (char_length(tekst) between 1 and 2000), aangemaakt timestamptz default now(), verwijderd boolean not null default false);
create index on public.berichten(groep_id, id desc);
create table public.blokkades(user_id uuid references auth.users on delete cascade, geblokkeerd uuid references auth.users on delete cascade, primary key(user_id,geblokkeerd));
create table public.rapporten(id bigint generated always as identity primary key, melder uuid references auth.users on delete set null, soort text not null check (soort in ('bericht','groep','notitie','gebruiker')), doel text not null, reden text not null check (char_length(reden) between 1 and 500), status text not null default 'open' check (status in ('open','afgehandeld')), aangemaakt timestamptz default now());
create table public.groep_taken(id uuid primary key default gen_random_uuid(), groep_id uuid not null references public.groepen on delete cascade, titel text not null check (char_length(titel) between 1 and 120), wie uuid references auth.users on delete set null, deadline date, klaar boolean not null default false, door uuid references auth.users on delete set null, aangemaakt timestamptz default now());
create table public.groep_voorstellen(id uuid primary key default gen_random_uuid(), groep_id uuid not null references public.groepen on delete cascade, titel text not null check (char_length(titel) between 1 and 120), opties jsonb not null default '[]', stemmen jsonb not null default '{}', gekozen text, door uuid references auth.users on delete set null, aangemaakt timestamptz default now());
create table public.groep_links(id uuid primary key default gen_random_uuid(), groep_id uuid not null references public.groepen on delete cascade, titel text not null check (char_length(titel) between 1 and 120), url text not null check (url ~* '^https?://' and char_length(url)<=500), door uuid references auth.users on delete set null, aangemaakt timestamptz default now());
alter table public.groepen enable row level security; alter table public.groep_leden enable row level security; alter table public.profielen enable row level security; alter table public.berichten enable row level security; alter table public.blokkades enable row level security; alter table public.rapporten enable row level security; alter table public.groep_taken enable row level security; alter table public.groep_voorstellen enable row level security; alter table public.groep_links enable row level security;

create or replace function intern.lid_van(g uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.groep_leden where groep_id=g and user_id=auth.uid()) $$;
create or replace function intern.deelt_groep(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select u=auth.uid() or exists(select 1 from public.groep_leden a join public.groep_leden b on a.groep_id=b.groep_id where a.user_id=auth.uid() and b.user_id=u) $$;
create or replace function intern.geblokkeerd(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.blokkades where (user_id=auth.uid() and geblokkeerd=u) or (user_id=u and geblokkeerd=auth.uid())) $$;
create or replace function intern.prive_geblokkeerd(g uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.groepen x where x.id=g and x.soort='prive') and exists(select 1 from public.groep_leden l where l.groep_id=g and l.user_id<>auth.uid() and intern.geblokkeerd(l.user_id)) $$;
grant usage on schema intern to authenticated;
grant execute on function intern.lid_van(uuid), intern.deelt_groep(uuid), intern.geblokkeerd(uuid), intern.prive_geblokkeerd(uuid) to authenticated;

create policy g_sel on public.groepen for select to authenticated using (intern.lid_van(id) or public.is_beheerder());
create policy g_upd on public.groepen for update to authenticated using (eigenaar=auth.uid()) with check (eigenaar=auth.uid());
create policy g_del on public.groepen for delete to authenticated using (eigenaar=auth.uid() or public.is_beheerder());
create policy l_sel on public.groep_leden for select to authenticated using (intern.lid_van(groep_id) or public.is_beheerder());
create policy l_upd on public.groep_leden for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy l_del on public.groep_leden for delete to authenticated using (user_id=auth.uid() or public.is_beheerder() or exists(select 1 from public.groepen g where g.id=groep_id and g.eigenaar=auth.uid()));
create policy p_sel on public.profielen for select to authenticated using (intern.deelt_groep(user_id) or public.is_beheerder());
create policy p_ins on public.profielen for insert to authenticated with check (user_id=auth.uid());
create policy p_upd on public.profielen for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy b_sel on public.berichten for select to authenticated using ((intern.lid_van(groep_id) and not intern.geblokkeerd(user_id)) or public.is_beheerder());
create policy b_ins on public.berichten for insert to authenticated with check (user_id=auth.uid() and intern.lid_van(groep_id) and not intern.prive_geblokkeerd(groep_id));
create policy b_upd on public.berichten for update to authenticated using (user_id=auth.uid() or public.is_beheerder()) with check (user_id=auth.uid() or public.is_beheerder());
create policy bl_all on public.blokkades for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and geblokkeerd<>auth.uid());
create policy r_sel on public.rapporten for select to authenticated using (public.is_beheerder());
create policy r_upd on public.rapporten for update to authenticated using (public.is_beheerder());
create policy t_all on public.groep_taken for all to authenticated using (intern.lid_van(groep_id)) with check (intern.lid_van(groep_id));
create policy v_all on public.groep_voorstellen for all to authenticated using (intern.lid_van(groep_id)) with check (intern.lid_van(groep_id));
create policy k_all on public.groep_links for all to authenticated using (intern.lid_van(groep_id)) with check (intern.lid_van(groep_id));
create policy t_beh on public.groep_taken for select to authenticated using (public.is_beheerder());
create policy k_beh on public.groep_links for all to authenticated using (public.is_beheerder());

create or replace function public.groep_maak(p_naam text, p_soort text) returns json language plpgsql security definer set search_path='' as $$
declare g uuid; c text; begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 if p_soort not in ('klas','groep','prive') then raise exception 'ongeldig'; end if;
 if (select count(*) from public.groepen where eigenaar=auth.uid() and aangemaakt>now()-interval '1 day')>=10 then raise exception 'te veel groepen vandaag'; end if;
 c := upper(substr(translate(encode(gen_random_bytes(6),'base64'),'+/=Il0O1',''),1,6));
 insert into public.groepen(naam,soort,code,eigenaar) values (trim(p_naam),p_soort,c,auth.uid()) returning id into g;
 insert into public.groep_leden(groep_id,user_id,rol) values (g,auth.uid(),'eigenaar');
 return json_build_object('id',g,'code',c); end $$;
create or replace function public.groep_toetreden(p_code text) returns json language plpgsql security definer set search_path='' as $$
declare g public.groepen; begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 select * into g from public.groepen where code=upper(trim(p_code));
 if g.id is null then raise exception 'Deze code bestaat niet.'; end if;
 if g.soort='prive' and (select count(*) from public.groep_leden where groep_id=g.id)>=2 and not exists(select 1 from public.groep_leden where groep_id=g.id and user_id=auth.uid()) then raise exception 'Deze privéchat is al vol.'; end if;
 insert into public.groep_leden(groep_id,user_id) values (g.id,auth.uid()) on conflict do nothing;
 return json_build_object('id',g.id,'naam',g.naam,'soort',g.soort); end $$;
create or replace function public.rapporteer(p_soort text, p_doel text, p_reden text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 insert into public.rapporten(melder,soort,doel,reden) values (auth.uid(),p_soort,p_doel,left(p_reden,500));
 perform intern.meld_beheerders('Melding: '||p_soort, left(p_reden,120), 'admin:meldingen', 'rapport-'||p_soort||'-'||p_doel); end $$;
revoke all on function public.groep_maak(text,text), public.groep_toetreden(text), public.rapporteer(text,text,text) from public, anon;
grant execute on function public.groep_maak(text,text), public.groep_toetreden(text), public.rapporteer(text,text,text) to authenticated;
alter publication supabase_realtime add table public.berichten;
