create or replace function intern.push_nu() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://ngcmkmyybqgtjmcjgpjo.supabase.co/functions/v1/meldingen',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select waarde from intern.geheim where naam = 'cron')),
    body := '{}'::jsonb);
  return null;
exception when others then return null;
end $$;
revoke all on function intern.push_nu() from public, anon, authenticated;
drop trigger if exists push_nu_ins on public.notificaties;
drop trigger if exists push_nu_upd on public.notificaties;
create trigger push_nu_ins after insert on public.notificaties for each statement execute function intern.push_nu();
create trigger push_nu_upd after update of aangemaakt on public.notificaties for each statement execute function intern.push_nu();
