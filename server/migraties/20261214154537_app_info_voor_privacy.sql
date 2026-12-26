create table public.app_info (
  id boolean primary key default true check (id),
  contact text not null default '' check (length(contact) <= 120),
  ouder text not null default '' check (length(ouder) <= 100)
);
alter table public.app_info enable row level security;
create policy app_info_lezen on public.app_info for select to anon, authenticated using (true);
create policy app_info_wijzigen on public.app_info for update to authenticated using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
grant execute on function public.is_beheerder() to authenticated;
insert into public.app_info default values;
