CREATE OR REPLACE FUNCTION public.items_vast()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if current_user not in ('authenticated','anon') then return coalesce(new, old); end if; -- sync en beheer lopen via eigen functies
  if tg_op = 'INSERT' then
    if new.bron is not null then raise exception 'alleen de extensie voegt Smartschool-gegevens toe' using errcode = '42501'; end if;
  elsif tg_op = 'DELETE' then
    if old.bron is not null then raise exception 'dit komt uit Smartschool; meld een fout' using errcode = '42501'; end if;
  elsif old.bron is not null or new.bron is not null then
    -- zelf aanpasbaar: afvinken, en bij punten aangeven of ze formatief zijn
    if new.bron is distinct from old.bron or new.verwijderd is distinct from old.verwijderd
       or new.soort <> old.soort or new.id <> old.id or new.user_id <> old.user_id
       or (coalesce(new.eigen, '{}'::jsonb) - 'klaar' - 'formatief') is distinct from (coalesce(old.eigen, '{}'::jsonb) - 'klaar' - 'formatief') then
      raise exception 'dit komt uit Smartschool; meld een fout' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $function$;
