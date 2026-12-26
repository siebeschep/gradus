create table public.examenperiodes (
  id bigint generated always as identity primary key,
  naam text not null check (length(btrim(naam)) between 1 and 80),
  van date not null,
  tot date not null,
  bereik text not null check (bereik in ('iedereen','niveau','school')),
  doel text not null default '' check (length(doel) <= 60),
  check (tot >= van)
);
alter table public.examenperiodes enable row level security;
create policy lezen on public.examenperiodes for select using (true);
create policy beheren on public.examenperiodes for all using ((select is_beheerder())) with check ((select is_beheerder()));
