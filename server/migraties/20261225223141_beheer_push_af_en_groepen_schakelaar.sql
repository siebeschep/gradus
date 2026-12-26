alter table public.schakelaars drop constraint schakelaars_functie_check;
alter table public.schakelaars add constraint schakelaars_functie_check check (functie in ('punten','agenda','berichten','vakken','groepen','focus','streak','aftellen','notities','grafieken','doelen','halen','melden','meldingen','examens','boekentas'));
-- true = dit toestel krijgt geen beheermeldingen meer; false = Gradus zelf gebruikt dit toestel ook, dan blijven ze komen.
create or replace function public.push_afmelden_beheer(p_endpoint text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_beheerder() then raise exception 'geen toegang' using errcode = '42501'; end if;
  delete from public.push_abonnementen where endpoint = p_endpoint and user_id = auth.uid() and enkel_admin;
  return not exists (select 1 from public.push_abonnementen where endpoint = p_endpoint and user_id = auth.uid());
end $$;
revoke all on function public.push_afmelden_beheer(text) from public, anon;
grant execute on function public.push_afmelden_beheer(text) to authenticated;
notify pgrst, 'reload schema';
