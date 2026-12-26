-- Bij het aanmelden: heeft dit adres al een account met wachtwoord? true / false, of null als de limiet bereikt is.
-- Er wordt niets over de vrager of het adres bewaard, enkel hoeveel keer er per tien minuten gekeken is.
create table intern.email_kijk (blok timestamptz primary key, n int not null default 0);
alter table intern.email_kijk enable row level security;
revoke all on intern.email_kijk from public, anon, authenticated;

create or replace function public.email_bestaat(p_email text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email)); v_nu int; v_uur int; v_dag int;
begin
  if v_email is null or length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return null; end if;
  insert into intern.email_kijk as k (blok, n) values (date_bin('10 minutes', now(), timestamptz '2026-01-01'), 1)
    on conflict (blok) do update set n = k.n + 1 returning k.n into v_nu;
  delete from intern.email_kijk where blok < now() - interval '25 hours';
  select coalesce(sum(n) filter (where blok > now() - interval '1 hour'), 0), coalesce(sum(n), 0) into v_uur, v_dag from intern.email_kijk;
  if v_nu > 40 or v_uur > 100 or v_dag > 300 then return null; end if;
  return exists (select 1 from auth.users u where lower(u.email) = v_email and u.email_confirmed_at is not null and coalesce(u.encrypted_password, '') <> '');
end $$;
revoke all on function public.email_bestaat(text) from public, authenticated;
grant execute on function public.email_bestaat(text) to anon;
notify pgrst, 'reload schema';
