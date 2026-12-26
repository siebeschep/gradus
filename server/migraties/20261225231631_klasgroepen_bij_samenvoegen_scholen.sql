create function public.beheer_klas_school(p_van uuid, p_naar uuid) returns integer language plpgsql security definer set search_path to '' as $$
declare n int; begin
  if not public.is_beheerder() then raise exception 'geen beheerder' using errcode = '42501'; end if;
  update public.groepen g set school = p_naar where g.school = p_van and g.klas is not null and not exists (select 1 from public.groepen x where x.school = p_naar and x.klas = g.klas);
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.beheer_klas_school(uuid, uuid) from public, anon; grant execute on function public.beheer_klas_school(uuid, uuid) to authenticated;
