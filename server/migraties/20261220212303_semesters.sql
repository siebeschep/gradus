create table public.semesters (
  id bigint generated always as identity primary key,
  start1 date not null,
  start2 date not null,
  bereik text not null check (bereik in ('iedereen','niveau','school')),
  doel text not null default '' check (length(doel) <= 60),
  check (start2 > start1)
);
alter table public.semesters enable row level security;
create policy lezen on public.semesters for select using (true);
create policy beheren on public.semesters for all using ((select is_beheerder())) with check ((select is_beheerder()));
