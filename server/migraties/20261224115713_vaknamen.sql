-- Andere naam voor een vak: geldt voor alles met die naam, ook wat later uit Smartschool komt.
create table public.vaknamen (
  id bigint generated always as identity primary key,
  van text not null check (length(btrim(van)) between 1 and 200),
  sleutel text not null check (length(sleutel) between 1 and 200),
  naar text not null check (length(btrim(naar)) between 1 and 100),
  bereik text not null check (bereik in ('iedereen','niveau','school','gebruiker')),
  doel text not null default '' check (length(doel) <= 60),
  unique (sleutel, bereik, doel)
);
alter table public.vaknamen enable row level security;
create policy lezen on public.vaknamen for select to authenticated using (bereik <> 'gebruiker' or doel = (select auth.uid())::text or (select public.is_beheerder()));
create policy toevoegen on public.vaknamen for insert to authenticated with check ((select public.is_beheerder()));
create policy wijzigen on public.vaknamen for update to authenticated using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
create policy wissen on public.vaknamen for delete to authenticated using ((select public.is_beheerder()));
