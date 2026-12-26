drop policy ka_lees on public.klas_aanvragen;
create policy ka_lees on public.klas_aanvragen for select to authenticated using (user_id = (select auth.uid()) or ((status = 'wacht' or beslist_op > now() - interval '5 minutes') and intern.lid_van(groep_id)));
