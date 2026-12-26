drop policy k_all on public.groep_links;
drop policy t_all on public.groep_taken;
drop policy v_all on public.groep_voorstellen;
create policy v_beh on public.groep_voorstellen for all to authenticated using (public.is_beheerder());
