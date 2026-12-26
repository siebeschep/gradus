-- 28: groep_maak zoals ze in de databank al werkt. De eerste versie gebruikte een functie die daar niet te vinden was.
CREATE OR REPLACE FUNCTION public.groep_maak(p_naam text, p_soort text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g uuid; c text; begin
 if auth.uid() is null then raise exception 'niet aangemeld'; end if;
 if p_soort not in ('klas','groep','prive') then raise exception 'ongeldig'; end if;
 if (select count(*) from public.groepen where eigenaar=auth.uid() and aangemaakt>now()-interval '1 day')>=10 then raise exception 'te veel groepen vandaag'; end if;
 c := upper(substr(md5(random()::text||clock_timestamp()::text||auth.uid()::text),1,8));
 insert into public.groepen(naam,soort,code,eigenaar) values (trim(p_naam),p_soort,c,auth.uid()) returning id into g;
 insert into public.groep_leden(groep_id,user_id,rol) values (g,auth.uid(),'eigenaar');
 return json_build_object('id',g,'code',c); end $function$;
