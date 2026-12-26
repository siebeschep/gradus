create or replace function public.rapporteer(p_soort text, p_doel text, p_reden text) returns void language plpgsql security definer set search_path = '' as $f$
begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 if (select count(*) from public.rapporten where melder = auth.uid() and aangemaakt > now() - interval '1 day') >= 20 then raise exception 'te veel meldingen vandaag'; end if;
 insert into public.rapporten(melder,soort,doel,reden) values (auth.uid(),p_soort,p_doel,left(p_reden,500));
 perform intern.meld_beheerders('Nieuw rapport: '||p_soort, left(p_reden,120), 'admin:rapporten', 'rapport-'||p_soort||'-'||p_doel);
end $f$;
