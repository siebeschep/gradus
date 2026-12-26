-- Demo-accounts van de beheerder. Alles schrijven gaat via de edge function "demo"; de beheerder mag enkel lezen.
create table public.demo_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  soort text not null check (soort in ('nieuw','secundair','examens','hoger')),
  naam text not null check (length(naam) between 1 and 60),
  email text not null unique check (email ~ '^demo-[0-9]+@gradus\.test$'),
  code text not null check (code ~ '^[0-9]{8}$'),
  pogingen int not null default 0,
  poging_vanaf timestamptz not null default now(),
  aangemaakt timestamptz not null default now(),
  gevuld timestamptz not null default now()
);
alter table public.demo_accounts enable row level security;
revoke all on public.demo_accounts from anon, authenticated;
grant select on public.demo_accounts to authenticated;
create policy demo_beheer_lees on public.demo_accounts for select to authenticated using ((select public.is_beheerder()));

-- Demo telt niet mee: geen bericht aan "iedereen", en de beheerder krijgt geen "Nieuwe gebruiker".
create or replace function public.beheer_meld(p_bereik text, p_doel text, p_titel text, p_tekst text default ''::text, p_scherm text default 'vandaag'::text)
returns integer language plpgsql security definer set search_path to '' as $function$
declare v int; s text := 'beheer:' || gen_random_uuid();
begin
  if not public.is_beheerder() then raise exception 'geen beheerder' using errcode = '42501'; end if;
  if p_bereik not in ('iedereen', 'niveau', 'school', 'gebruiker') or length(trim(p_titel)) < 1 then raise exception 'ongeldige melding'; end if;
  insert into public.notificaties (user_id, soort, titel, tekst, scherm, sleutel)
  select a.id, 'beheer', left(trim(p_titel), 120), left(coalesce(p_tekst, ''), 500), coalesce(nullif(p_scherm, ''), 'vandaag'), s
  from auth.users a left join public.instellingen i on i.user_id = a.id
  where p_bereik = 'gebruiker' and a.id::text = p_doel
     or not exists (select 1 from public.demo_accounts d where d.user_id = a.id) and (
        p_bereik = 'iedereen'
     or p_bereik = 'niveau' and coalesce(i.data->>'niveau', 'secundair') = p_doel
     or p_bereik = 'school' and i.data->>'school' = p_doel);
  get diagnostics v = row_count;
  return v;
end $function$;

create or replace function intern.admin_trigger() returns trigger language plpgsql security definer set search_path to '' as $function$
declare wie text;
begin
  begin
    if tg_table_name = 'meldingen' then
      select nullif(data->>'naam', '') into wie from public.instellingen where user_id = new.user_id;
      perform intern.meld_beheerders('Fout gemeld', concat_ws(': ', wie, nullif(new.titel, '')), 'admin:meldingen', 'fout:' || new.id);
    elsif tg_table_name = 'scholen' then
      if new.status = 'wacht' then
        perform intern.meld_beheerders('Nieuwe school om goed te keuren', concat_ws(' · ', new.naam, nullif(new.gemeente, '')), 'admin:scholen', 'school:' || new.id);
      end if;
    elsif new.data->>'ingesteld' = 'true' and (tg_op = 'INSERT' or coalesce(old.data->>'ingesteld', '') <> 'true')
          and not exists (select 1 from public.beheerders where user_id = new.user_id)
          and not exists (select 1 from public.demo_accounts where user_id = new.user_id) then
      perform intern.meld_beheerders('Nieuwe gebruiker', concat_ws(' · ', nullif(new.data->>'naam', ''), nullif(new.data->>'niveau', '')), 'admin:gebruikers', 'gebruiker:' || new.user_id);
    end if;
  exception when others then raise warning 'beheerdersmelding: %', sqlerrm; -- de actie van de gebruiker gaat altijd door
  end;
  return new;
end $function$;
