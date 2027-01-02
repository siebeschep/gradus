-- Systeem in de beheerapp: opslag, gebruik en werking. Enkel een beheerder kan dit opvragen.
-- Per dag blijft enkel het aantal actieve leerlingen bewaard, zonder wie.
create table if not exists intern.actief_dagen (dag date primary key, aantal integer not null default 0);
alter table intern.actief_dagen enable row level security;
revoke all on intern.actief_dagen from public, anon, authenticated;

-- Wanneer een leerling Gradus het laatst opende (niet: wanneer de extensie iets ophaalde). Zonder demo-accounts.
create or replace function intern.laatst_open() returns table (id uuid, op timestamptz) language sql stable security definer set search_path = '' as $$
  select u.id, greatest(u.last_sign_in_at, max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC')))
  from auth.users u left join auth.sessions s on s.user_id = u.id
  where not exists (select 1 from public.demo_accounts d where d.user_id = u.id)
  group by u.id, u.last_sign_in_at $$;
create or replace function intern.tel_actief() returns void language sql security definer set search_path = '' as $$
  insert into intern.actief_dagen as a (dag, aantal)
  select (now() at time zone 'Europe/Brussels')::date, count(*) from intern.laatst_open() where (op at time zone 'Europe/Brussels')::date = (now() at time zone 'Europe/Brussels')::date
  on conflict (dag) do update set aantal = greatest(a.aantal, excluded.aantal) $$;
revoke all on function intern.laatst_open(), intern.tel_actief() from public, anon, authenticated;

create or replace function public.beheer_systeem() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare echt uuid[];
begin
  perform public.beheer_controle();
  select array_agg(l.id) into echt from intern.laatst_open() l;
  return jsonb_build_object(
    'databank', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'logboek', pg_catalog.pg_total_relation_size('cron.job_run_details'::regclass),
    'logboek_oud', (select case when count(*) = 0 then 0 else (pg_catalog.pg_total_relation_size('cron.job_run_details'::regclass) * (count(*) filter (where start_time < now() - interval '7 days')) / count(*))::bigint end from cron.job_run_details),
    'items', pg_catalog.pg_total_relation_size('public.items'::regclass), 'items_n', (select count(*) from public.items),
    'meldingen', pg_catalog.pg_total_relation_size('public.notificaties'::regclass) + pg_catalog.pg_total_relation_size('net._http_response'::regclass),
    'bestanden', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'per_wie', (select coalesce(jsonb_agg(jsonb_build_object('id', w, 'n', n, 'b', b) order by b desc), '[]') from (
      select user_id w, count(*) n, coalesce(sum(grootte), 0) b from public.school_bestanden where gezet is not null group by user_id) x),
    'fout', (select count(*) from public.school_bestanden where fout is not null),
    'leerlingen', coalesce(cardinality(echt), 0),
    'open', (select coalesce(jsonb_object_agg(id, op), '{}') from intern.laatst_open() where op is not null),
    'dagen', (select coalesce(jsonb_object_agg(dag, aantal), '{}') from intern.actief_dagen where dag > current_date - 15),
    'gebruik', jsonb_build_object(
      'push', (select count(distinct user_id) from public.push_abonnementen where not enkel_admin and user_id = any(echt)),
      'gekoppeld', (select count(distinct user_id) from public.koppelingen where user_id = any(echt)),
      'chat', (select count(distinct user_id) from public.berichten where user_id = any(echt)),
      'focus', (select count(distinct user_id) from public.activiteit where user_id = any(echt)),
      'boekentas', (select count(*) from public.instellingen where data ? 'boekentas' and user_id = any(echt)),
      'notities', (select count(distinct user_id) from public.notities where user_id = any(echt))),
    'taken', (select coalesce(jsonb_agg(jsonb_build_object('naam', j.jobname, 'schema', j.schedule, 'aan', j.active, 'laatst', r.op, 'goed', r.goed, 'mislukt', r.mislukt)), '[]')
      from cron.job j cross join lateral (select max(d.start_time) op, (array_agg(d.status order by d.start_time desc))[1] is distinct from 'failed' goed,
        count(*) filter (where d.status = 'failed') mislukt from cron.job_run_details d where d.jobid = j.jobid and d.start_time > now() - interval '1 day') r where j.jobname like 'gradus-%'),
    'koppelingen', (select coalesce(jsonb_agg(jsonb_build_object('id', user_id, 'laatst', laatst)), '[]') from (select user_id, max(laatst) laatst from public.koppelingen where user_id = any(echt) group by user_id) k),
    'push', jsonb_build_object('week', (select count(*) from public.notificaties where verzonden > now() - interval '7 days'),
      'wachten', (select count(*) from public.notificaties where verzonden is null and aangemaakt between now() - interval '1 day' and now() - interval '5 minutes'),
      'toestellen', (select count(*) from public.push_abonnementen)));
end $$;
revoke all on function public.beheer_systeem() from public, anon;
grant execute on function public.beheer_systeem() to authenticated;

-- Enkel het logboek van de automatische taken, ouder dan 7 dagen, en enkel als de beheerder op de knop tikt. Opnieuw vullen geeft de plaats echt vrij.
create or replace function public.beheer_ruim_logboek() returns bigint language plpgsql security definer set search_path = '' as $$
declare voor bigint;
begin
  perform public.beheer_controle();
  voor := pg_catalog.pg_total_relation_size('cron.job_run_details'::regclass);
  create temp table log_houden on commit drop as select * from cron.job_run_details where start_time >= now() - interval '7 days' or start_time is null;
  truncate cron.job_run_details;
  insert into cron.job_run_details select * from pg_temp.log_houden;
  return greatest(0, voor - pg_catalog.pg_total_relation_size('cron.job_run_details'::regclass));
end $$;
revoke all on function public.beheer_ruim_logboek() from public, anon;
grant execute on function public.beheer_ruim_logboek() to authenticated;

select cron.schedule('gradus-actief', '*/10 * * * *', 'select intern.tel_actief();');
