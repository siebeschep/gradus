alter table public.groep_taken add column uur time;
grant update (uur) on public.groep_taken to authenticated;
