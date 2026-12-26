create table public.vakanties (
  id uuid primary key default gen_random_uuid(),
  naam text not null check (length(btrim(naam)) between 1 and 80),
  van date not null,
  tot date not null,
  bereik text not null default 'niveau' check (bereik in ('iedereen','niveau','school')),
  doel text not null default 'secundair' check (length(doel) <= 60),
  check (tot >= van)
);
alter table public.vakanties enable row level security;
create policy lezen on public.vakanties for select to authenticated using (true);
create policy beheren on public.vakanties for all to authenticated using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
revoke all on public.vakanties from anon;
grant select, insert, update, delete on public.vakanties to authenticated;

insert into public.vakanties (naam, van, tot) values
 ('Herfstvakantie','2026-11-02','2026-11-08'),
 ('Wapenstilstand','2026-11-11','2026-11-11'),
 ('Kerstvakantie','2026-12-21','2027-01-03'),
 ('Krokusvakantie','2027-02-08','2027-02-14'),
 ('Paasvakantie','2027-03-29','2027-04-11'),
 ('Dag van de arbeid','2027-05-01','2027-05-01'),
 ('Hemelvaart','2027-05-06','2027-05-06'),
 ('Pinkstermaandag','2027-05-17','2027-05-17'),
 ('Zomervakantie','2027-07-01','2027-08-31');

-- is die hele dag vrij voor deze gebruiker?
create or replace function intern.vrij(p_user uuid, p_data jsonb, p_dag date) returns boolean
 language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.vakanties v where p_dag between v.van and v.tot
      and (v.bereik = 'iedereen' or v.bereik = 'niveau' and v.doel = coalesce(p_data->>'niveau', 'secundair') or v.bereik = 'school' and v.doel = p_data->>'school'))
    or exists (select 1 from (select coalesce(bron, '{}'::jsonb) || coalesce(eigen, '{}'::jsonb) w from public.items where user_id = p_user and soort = 'agenda' and not verwijderd) x
      where (w->>'pe' = 'planned-lesson-free-days' or (lower(coalesce(w->>'type', '')) = 'vrije dag' and coalesce(w->>'heleDag', 'false') = 'true'))
        and nullif(w->>'van', '') is not null
        and p_dag between ((w->>'van')::timestamptz at time zone 'Europe/Brussels')::date
            and ((coalesce(nullif(w->>'tot', ''), w->>'van')::timestamptz - interval '1 millisecond') at time zone 'Europe/Brussels')::date) $$;

do $$
declare d text;
begin
  select pg_get_functiondef('intern.plan_meldingen(timestamptz)'::regprocedure) into d;
  d := replace(d, 'and not (verborgen and (smartschool or', 'and not (smartschool and intern.vrij(u.user_id, u.data, doel))
          and not (verborgen and (smartschool or');
  if position('intern.vrij' in d) = 0 then raise exception 'plan_meldingen niet aangepast'; end if;
  execute d;
end $$;
